import {createCursors} from './cursors.js'

// A stage plays one row of cues at a time. It never dispatches browser input.
export function createStage(root, layer, options={}) {
  const life = new AbortController()
  const reducedMotion = options.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches
  const overlay = createCursors(layer, {root, cast:options.cast, reducedMotion})
  let turn = new AbortController()
  function revise() {
    turn.abort()
    overlay.clear()
    turn = new AbortController()
  }
  function destroy() {
    if (life.signal.aborted) return
    options.signal?.removeEventListener('abort',destroy)
    life.abort()
    turn.abort()
    overlay.destroy()
  }
  async function play(steps, log=true) {
    const signal = turn.signal
    for (const row of steps) {
      if (signal.aborted || life.signal.aborted) return false
      await Promise.all([].concat(row).map(step => {
        if (signal.aborted) return
        if (log) options.onEvent?.(step)
        if (options.visible?.()!==false) return overlay.play(step,signal)
      }))
    }
    return !signal.aborted && !life.signal.aborted
  }
  if (options.signal?.aborted) destroy()
  else options.signal?.addEventListener('abort',destroy,{once:true})
  return {
    signal:life.signal, reducedMotion, revise, destroy,
    sequence:steps => play(steps), cue:step => play([step]),
    locate:step => play([{actor:step.actor, to:step.to || step.from}],false),
    event(actor,detail) { if (!life.signal.aborted) options.onEvent?.({actor,detail}) }
  }
}

// Opt in after mounting a static scene. Dynamic targets may appear mid-sequence.
export function validateSteps(root,steps) {
  const known=new Set(['point','mark','type','carry','check','fan','fail'])
  const anchors=new Set([...root.querySelectorAll('[data-target]')].map(el=>el.dataset.target))
  const issues=[]
  steps.forEach((step,i)=>{
    const actors=new Set()
    for(const event of Array.isArray(step)?step:[step]){
      const actor=String(event.actor??'').trim().toLowerCase()
      const flag=message=>issues.push({step:i+1,actor,message})
      if(!actor)flag('Missing actor')
      else if(actors.has(actor))flag('Actor used twice in parallel')
      actors.add(actor)
      if(!known.has(event.verb))flag('Unknown verb '+event.verb)
      const targets=new Set([event.to,event.from,...(event.targets??[])].filter(Boolean))
      if(!targets.size)flag('Missing target')
      for(const target of targets)if(!anchors.has(target))flag('Unknown target '+target)
    }
  })
  return issues
}
