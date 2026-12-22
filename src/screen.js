// Watches many streams of events and says when a rule starts to hold.
// Every key keeps its own rolling window. Nothing here polls or opens a socket.
export function createScreen({window=60_000, rules=[], limit=5000}={}) {
  if (!(window > 0)) throw new RangeError('Invalid window')
  for (const rule of rules) {
    if (!rule.id || typeof rule.when !== 'function') throw new TypeError('A rule needs an id and a when function')
    if (rules.filter(r => r.id === rule.id).length > 1) throw new Error('Duplicate rule '+rule.id)
  }
  const streams = new Map()

  function trim(stream, now) {
    let n = 0
    while (n < stream.events.length && stream.events[n].t <= now-window) n++
    if (stream.events.length-n > limit) n = stream.events.length-limit
    if (n) stream.events.splice(0,n)
  }
  function measure(stream) {
    const {events} = stream, by = new Map()
    let sum = 0, min = Infinity, max = -Infinity
    for (const {value, actor} of events) {
      sum += value; min = Math.min(min,value); max = Math.max(max,value)
      if (actor !== undefined) by.set(actor,(by.get(actor) ?? 0)+Math.abs(value))
    }
    const moved = [...by.values()].reduce((a,b) => a+b,0), first = events[0], last = events.at(-1)
    const [leader, most] = [...by].reduce((a,b) => b[1] > a[1] ? b : a,[undefined,0])
    return {count:events.length, sum, mean:events.length ? sum/events.length : 0,
      min:events.length ? min : 0, max:events.length ? max : 0,
      first:first?.value ?? 0, last:last?.value ?? 0,
      actors:by.size, leader, share:moved ? most/moved : 0}
  }

  // Late events are sorted into place. Those older than the window are dropped.
  function push(event) {
    const {key, t, value=1} = event
    if (key === undefined || !Number.isFinite(t) || !Number.isFinite(value)) throw new TypeError('An event needs a key, a time and a number')
    let stream = streams.get(key)
    if (!stream) streams.set(key,stream = {events:[],now:t,holds:new Map(),fired:new Map()})
    stream.now = Math.max(stream.now,t)
    if (t <= stream.now-window) return []
    let at = stream.events.length
    while (at && stream.events[at-1].t > t) at--
    stream.events.splice(at,0,{...event,value})
    trim(stream,stream.now)
    return check(key,stream)
  }
  function check(key, stream) {
    const stats = measure(stream), alerts = []
    for (const rule of rules) {
      const holds = Boolean(rule.when(stats,{key,events:stream.events,t:stream.now}))
      const last = stream.fired.get(rule.id)
      // Report the moment a rule begins to hold, not every event while it does.
      if (holds && !stream.holds.get(rule.id) && (last === undefined || stream.now-last >= (rule.cooldown ?? 0))) {
        stream.fired.set(rule.id,stream.now)
        alerts.push({rule:rule.id,key,t:stream.now,stats,note:rule.say?.(stats) ?? rule.id})
      }
      stream.holds.set(rule.id,holds)
    }
    return alerts
  }
  // Time passes for quiet streams too. Rules that stopped holding are released.
  function advance(now) {
    const alerts = []
    for (const [key,stream] of streams) {
      if (now <= stream.now) continue
      stream.now = now; trim(stream,now)
      if (stream.events.length) alerts.push(...check(key,stream))
      else stream.holds.clear()
    }
    return alerts
  }
  return {push, advance,
    stats:key => streams.has(key) ? measure(streams.get(key)) : null,
    active:key => [...(streams.get(key)?.holds ?? [])].filter(([,on]) => on).map(([id]) => id),
    keys:() => [...streams.keys()],
    forget:key => streams.delete(key)}
}
