// Records events with their times, and plays them back at any speed. Use it to
// show a finished run again without doing the work again.
export function createTape({limit=10_000, clock=()=>performance.now()}={}) {
  const events = []
  let start
  return {
    record(event) {
      const now = clock()
      start ??= now
      events.push({at:now-start,event:structuredClone(event)})
      if (events.length > limit) events.shift()
    },
    get length() { return events.length },
    toJSON:() => ({version:1,events:events.map(e => ({...e}))}),
    clear() { events.length = 0; start = undefined }
  }
}

export async function playTape(tape, onEvent, {speed=1, signal, longest=Infinity}={}) {
  const {version, events} = tape.toJSON?.() ?? tape
  if (version !== 1 || !Array.isArray(events)) throw new TypeError('Not a tape')
  if (!(speed > 0)) throw new RangeError('Invalid speed')
  let at = events[0]?.at ?? 0, due = performance.now()
  for (const entry of events) {
    // `longest` shortens the quiet stretches. The schedule is absolute, so
    // slow handlers do not make the rest late.
    due += Math.min(entry.at-at,longest)/speed
    at = entry.at
    const wait = due-performance.now()
    if (wait > 0 && !signal?.aborted) await new Promise(resolve => {
      const end = () => { clearTimeout(timer); signal?.removeEventListener('abort',end); resolve() }
      const timer = setTimeout(end,wait)
      signal?.addEventListener('abort',end,{once:true})
    })
    if (signal?.aborted) return false
    await onEvent(entry.event,entry.at)
  }
  return !signal?.aborted
}
