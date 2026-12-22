// Joins the scheduler to the cursors. A cursor works on its target for as long
// as the task runs, then carries the result or shows the failure.
import {createWorkflow} from './workflow.js'

const label = value => ['string','number'].includes(typeof value) ? String(value) : ''
const sleep = (ms, signal) => new Promise(resolve => {
  if (!ms || signal?.aborted) return resolve()
  const end = () => { clearTimeout(timer); signal?.removeEventListener('abort',end); resolve() }
  const timer = setTimeout(end,ms)
  signal?.addEventListener('abort',end,{once:true})
})
function dial(value) {
  if (typeof value !== 'number' || !(value >= 0 && value <= 1)) throw new RangeError('pace must be from 0 to 1')
  return value
}

// `stage` needs play(cue, signal), clear() and still(). See cursors.js.
export function connect(tasks, stage, {pace=.5, concurrency=4, reuse=true, onEvent}={}) {
  let amount = dial(pace), show = new AbortController()
  // Nobody waits for motion that nobody can see.
  const visible = () => stage.still() ? 0 : amount
  const scenes = new Map(), work = new Map()
  let loops = new Map()

  const flow = createWorkflow(tasks.map(task => {
    const {id, actor=id, needs, run} = task
    scenes.set(id,{...task,actor})
    return {id, actor, needs, run:async ctx => {
      const {signal} = ctx, began = performance.now()
      const job = Promise.resolve().then(()=>run(ctx))
      const timed = job.then(()=>{},()=>{}).then(()=>{ if (!signal.aborted) work.set(id,performance.now()-began) })
      await Promise.all([timed, sleep(visible()*1500,signal)])
      const value = await job
      if (signal.aborted) return value
      const carried = handoff(id,value,signal)
      // At pace 0 the cursor still carries the result, but nothing waits for it.
      if (visible()) await carried
      return value
    }}
  }),{concurrency,reuse})

  function handoff(id, value, signal) {
    const {actor,at,to,say=label} = scenes.get(id)
    loops.get(id)?.abort()
    if (at && to) return stage.play({actor,verb:'carry',from:at,to,value:say(value),ms:400+(visible()||1)*900},signal)
  }

  async function perform(id, signal) {
    const {actor,at,verb='mark'} = scenes.get(id)
    // The pause keeps this loop slow when a cue ends at once, such as in a
    // hidden tab or for a target that is not on screen.
    while (at && !signal.aborted) await Promise.all([stage.play({actor,verb,to:at},signal),sleep(250,signal)])
  }

  async function run(inputs={}, {force=false, signal}={}) {
    for (const id of Object.keys(inputs)) if (!scenes.has(id)) throw new Error('Unknown input '+id)
    show.abort()
    const mine = show = new AbortController(), acts = loops = new Map()
    const result = await flow.run(inputs,{force,signal,onEvent:event=>{
      const {id,status} = event
      if (status === 'running') {
        const act = new AbortController()
        mine.signal.addEventListener('abort',()=>act.abort(),{once:true})
        acts.set(id,act)
        perform(id,act.signal)
      } else acts.get(id)?.abort()
      if (status === 'failed' && !mine.signal.aborted) {
        const {actor,at} = scenes.get(id)
        if (at) stage.play({actor,verb:'fail',to:at,value:'failed'},mine.signal)
      }
      onEvent?.(event)
    }})
    if (result.status === 'cancelled') mine.abort()
    // What the tasks themselves took. The rest of the elapsed time is presentation.
    const ran = Object.keys(result.states).filter(id=>['done','failed'].includes(result.states[id]))
    return {...result, work:Object.fromEntries(ran.map(id=>[id,work.get(id)]))}
  }
  function stop() { show.abort(); flow.cancel() }
  return {run, stop, get pace() { return amount }, set pace(value) { amount = dial(value) },
    destroy() { stop(); stage.destroy?.() }}
}
