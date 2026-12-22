// Jobs that arrive over time. For a fixed graph of tasks use the workflow.
export function createQueue({work, concurrency=4, onEvent}={}) {
  if (typeof work !== 'function') throw new TypeError('Provide a work function')
  if (!Number.isInteger(concurrency) || concurrency < 1) throw new RangeError('Invalid concurrency')
  const waiting = [], running = new Set()
  let order = 0, paused = false, idle = []
  const emit = (job, status, more) => onEvent?.({id:job.id,item:job.item,status,waiting:waiting.length,running:running.size,...more})

  function settle(job, status, value) {
    running.delete(job)
    if (status === 'done') job.resolve(value); else job.reject(value)
    emit(job,status,status === 'done' ? {value} : {error:value})
    next()
  }
  function next() {
    while (!paused && waiting.length && running.size < concurrency) {
      const job = waiting.shift()
      running.add(job); emit(job,'running')
      Promise.resolve().then(() => work(job.item,{id:job.id,signal:job.stop.signal})).then(
        value => { if (running.has(job)) settle(job,'done',value) },
        error => { if (running.has(job)) settle(job,'failed',error) })
    }
    if (!waiting.length && !running.size) { idle.forEach(done => done()); idle = [] }
  }
  return {
    // Resolves with the result. Higher priorities go first, equal ones in order.
    add(item, {priority=0, id=order+1}={}) {
      const job = {id,item,priority,order:order++,stop:new AbortController()}
      const result = new Promise((resolve,reject) => Object.assign(job,{resolve,reject}))
      job.cancel = () => {
        const at = waiting.indexOf(job)
        if (at < 0 && !running.has(job)) return false
        if (at >= 0) waiting.splice(at,1)
        job.stop.abort()
        settle(job,'cancelled',new DOMException('Cancelled','AbortError'))
        return true
      }
      let at = waiting.length
      while (at && waiting[at-1].priority < priority) at--
      waiting.splice(at,0,job)
      emit(job,'waiting')
      // Start after this call, so that a batch is sorted before the first one runs.
      queueMicrotask(next)
      return Object.assign(result,{cancel:job.cancel,id})
    },
    pause() { paused = true },
    resume() { paused = false; next() },
    clear() { for (const job of [...waiting]) job.cancel() },
    idle:() => !waiting.length && !running.size ? Promise.resolve() : new Promise(done => idle.push(done)),
    get waiting() { return waiting.length },
    get running() { return running.size },
    get paused() { return paused }
  }
}
