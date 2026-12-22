// Reads the events of a finished run: when each task ran, what held the run up,
// and pictures of it as text or Mermaid.
const ends = new Set(['done','failed','cancelled'])

export function spans(events) {
  const open = new Map(), out = []
  for (const {id,actor,status,ms} of events) {
    if (status === 'running') { const span = {id,actor,start:ms,end:null,status}; open.set(id,span); out.push(span) }
    else if (ends.has(status) && open.has(id)) { Object.assign(open.get(id),{end:ms,status}); open.delete(id) }
    else out.push({id,actor,start:ms,end:ms,status})
  }
  const last = events.at(-1)?.ms ?? 0
  for (const span of open.values()) span.end = last
  return out
}
// The chain of tasks that led to the end: each one with the dependency it waited
// for longest. If the limit never held a task back, only shortening these helps.
export function criticalPath(tasks, events) {
  const by = new Map(spans(events).map(s => [s.id,s])), needs = new Map(tasks.map(t => [t.id,t.needs ?? []]))
  // With equal ends the later one wins, because it was waiting for the other.
  const latest = list => list.reduce((a,b) => !a || b.end >= a.end ? b : a,undefined)
  let at = latest([...by.values()].filter(s => s.end > s.start || s.status === 'done'))
  const path = []
  while (at) {
    path.unshift(at)
    at = latest((needs.get(at.id) ?? []).map(id => by.get(id)).filter(Boolean))
  }
  return path
}
export function measure(events) {
  const list = spans(events), elapsed = Math.max(0,...list.map(s => s.end)), busy = list.reduce((n,s) => n+s.end-s.start,0)
  const marks = list.filter(s => s.end > s.start).flatMap(s => [[s.start,1],[s.end,-1]]).sort((a,b) => a[0]-b[0] || a[1]-b[1])
  let now = 0, peak = 0
  for (const [,step] of marks) peak = Math.max(peak,now += step)
  return {elapsed, busy, peak, speedup:elapsed ? busy/elapsed : 1}
}
export function toText(events, {width=48}={}) {
  const list = spans(events), total = Math.max(1,...list.map(s => s.end)), pad = Math.max(0,...list.map(s => s.id.length))
  const marks = {done:'█',failed:'▒',cancelled:'░',running:'█'}
  return list.map(s => {
    if (!marks[s.status]) return s.id.padEnd(pad)+'  '+' '.repeat(width)+'  '+s.status
    const from = Math.min(width-1,Math.floor(s.start/total*width)), size = Math.max(1,Math.min(width-from,Math.round((s.end-s.start)/total*width)))
    return s.id.padEnd(pad)+'  '+(' '.repeat(from)+marks[s.status].repeat(size)).padEnd(width)+'  '+(s.end-s.start)+' ms'+(s.status === 'done' ? '' : ' '+s.status)
  }).join('\n')
}
export function toMermaid(tasks, states={}) {
  const key = new Map(tasks.map((t,i) => [t.id,'n'+i])), safe = s => String(s).replace(/["\\\n<>]/g,' ')
  return ['graph LR',
    ...tasks.map(t => `  ${key.get(t.id)}["${safe(t.id)}"]${states[t.id] ? ':::'+states[t.id] : ''}`),
    ...tasks.flatMap(t => (t.needs ?? []).map(n => `  ${key.get(n)} --> ${key.get(t.id)}`)),
    ...(Object.keys(states).length ? ['  classDef done fill:#d9f2e2','  classDef reused fill:#d9f2e2,stroke-dasharray:4','  classDef failed fill:#ffd9d6','  classDef blocked fill:#eee,color:#999'] : [])
  ].join('\n')
}
