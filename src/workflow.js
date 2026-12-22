// A bounded scheduler for trusted, local JS tasks. An actor can work on one
// task at a time. Tasks with no actor only share the overall concurrency limit.
function compile(steps) {
  if (!Array.isArray(steps) || !steps.length) throw new TypeError('Provide at least one task')
  const tasks = new Map()
  for (const {id, actor = '', needs = [], run} of steps) {
    if (typeof id !== 'string' || !id.trim()) throw new TypeError('Missing task ID')
    if (tasks.has(id)) throw new Error('Duplicate task '+id)
    if (typeof run !== 'function') throw new TypeError('Missing run function for '+id)
    if (!Array.isArray(needs) || new Set(needs).size !== needs.length)
      throw new TypeError('Expected distinct dependencies for '+id)
    tasks.set(id,{id, actor:actor.trim().toLowerCase(), needs:[...needs], run})
  }
  const order = [], visiting = new Set(), seen = new Set()
  function visit(id) {
    if (!tasks.has(id)) throw new Error('Unknown dependency '+id)
    if (visiting.has(id)) throw new Error('Dependency cycle through '+id)
    if (seen.has(id)) return
    visiting.add(id)
    const task = tasks.get(id)
    task.needs.forEach(visit)
    visiting.delete(id)
    seen.add(id)
    order.push(task)
  }
  tasks.forEach(({id})=>visit(id))
  return order
}

// Input keys are task IDs. With reuse enabled, keep inputs and outputs immutable.
// The previous complete pass is the only cache. Changing one input invalidates
// its task and all dependent tasks, even when its new output compares equal.
export function createWorkflow(steps, {concurrency=4, reuse=false}={}) {
  const tasks = compile(steps)
  if (!Number.isInteger(concurrency) || concurrency < 1) throw new RangeError('Invalid concurrency')
  const ids = new Set(tasks.map(task=>task.id))
  let active, previous = new Map()
  function cancel() { active?.abort() }

  async function run(inputs={}, {signal, onEvent, force=false}={}) {
    for (const id of Object.keys(inputs)) if (!ids.has(id)) throw new Error('Unknown input '+id)
    const values = new Map(), errors = new Map(), events = []
    const states = new Map(tasks.map(task=>[task.id, 'waiting']))
    const args = new Map(Object.entries(inputs))
    const started = performance.now()
    const pass = new AbortController()
    const abort = ()=>pass.abort()
    // Installing the successor first also handles a task starting another run
    // from its own abort listener.
    const prior = active
    active = pass
    prior?.abort()
    const stopped = new Promise(resolve=>{
      if (signal?.aborted || pass.signal.aborted) {
        pass.abort()
        resolve(null)
      } else {
        signal?.addEventListener('abort',abort,{once:true})
        pass.signal.addEventListener('abort',()=>resolve(null),{once:true})
      }
    })
    const inFlight = new Map(), busy = new Set()
    const completed = id=>['done','reused'].includes(states.get(id))
    const failed = id=>['failed','blocked'].includes(states.get(id))
    function emit({id,actor},status) {
      states.set(id,status)
      const event = {id,actor,status,ms:Math.round(performance.now()-started)}
      events.push(event)
      onEvent?.({...event,...(values.has(id) && {value:values.get(id)}),...(errors.has(id) && {error:errors.get(id)})})
    }
    function start(task) {
      const {id,actor,needs} = task
      if (actor) busy.add(actor)
      const deps = Object.fromEntries(needs.map(k=>[k,values.get(k)]))
      emit(task,'running')
      const pending = Promise.resolve().then(()=>{
        if (pass.signal.aborted) return
        return task.run({id,actor,input:args.get(id),deps,signal:pass.signal})
      })
      // Observe failures even if the pass is superseded before this task returns.
      inFlight.set(id,pending.then(value=>({task,value}),error=>({task,error})))
    }

    try {
      while (!pass.signal.aborted) {
        for (const task of tasks) {
          const {id,actor,needs} = task
          if (pass.signal.aborted) break
          if (states.get(id)!=='waiting') continue
          if (needs.some(failed)) { emit(task,'blocked'); continue }
          if (!needs.every(completed)) continue
          const cached = previous.get(id)
          if (!force && cached && Object.is(cached.input,args.get(id)) &&
              needs.every(k=>states.get(k)==='reused')) {
            values.set(id,cached.value)
            emit(task,'reused')
          } else if (inFlight.size<concurrency && !busy.has(actor)) {
            start(task)
          }
        }
        if (!inFlight.size || pass.signal.aborted) break
        const result = await Promise.race([stopped,...inFlight.values()])
        if (!result || pass.signal.aborted) break
        const {task} = result
        inFlight.delete(task.id)
        busy.delete(task.actor)
        if ('error' in result) {
          errors.set(task.id,result.error)
          emit(task,'failed')
        } else {
          values.set(task.id,result.value)
          emit(task,'done')
        }
      }
      const status = pass.signal.aborted ? 'cancelled' : errors.size ? 'failed' : 'done'
      if (status==='cancelled') {
        for (const task of tasks) if (['running','waiting'].includes(states.get(task.id))) {
          emit(task,'cancelled')
        }
      } else if (reuse && status==='done') {
        previous = new Map(tasks.map(({id})=>[id,{input:args.get(id),value:values.get(id)}]))
      }
      return {status,values:Object.fromEntries(values),errors:Object.fromEntries(errors),
        states:Object.fromEntries(states),events}
    } finally {
      signal?.removeEventListener('abort',abort)
      if (active===pass) active=undefined
      if (inFlight.size) pass.abort()
    }
  }
  return {run,cancel}
}
