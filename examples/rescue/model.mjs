// The entire input to the local release check is a single downloadable JSON file.
export const nodes = [
  {id:'ship', label:'Ship', deps:[], x:17, y:28},
  {id:'sky', label:'Sky', deps:[], x:17, y:72},
  {id:'hangar', label:'Hangar', deps:['ship'], x:50, y:28},
  {id:'flight', label:'Flight', deps:['ship','sky'], x:50, y:72},
  {id:'release', label:'Release', deps:['hangar','flight'], x:83, y:50}
]
const keys = {
  ship: ['dart','nova'],
  sky: ['moon','halo']
}
const pixels = {
  ship:['.....1.....','....111....','....121....','...12221...','.1.12221.1.','.111111111.','11131113111','13311111331','...3...3...','...4...4...','...........'],
  sky:['....111....','..1111111..','.111111111.','.111221122.','11122222222','12222222222','22222222223','.222332333.','.233333333.','..3333333..','....333....']
}

export function fixture(fault, fix = null) {
  if (!Object.hasOwn(keys, fault) || ![null,'link','key'].includes(fix)) {
    throw new RangeError('Unknown fault or repair')
  }
  const file = {bindings:{}, sprites:{}}
  for (const role of Object.keys(keys)) {
    const [old, current] = keys[role]
    file.bindings[role] = role === fault && fix !== 'link' ? old : current
    const name = role === fault && fix === 'key' ? old : current
    file.sprites[name] = {role, pixels:pixels[role].slice()}
  }
  return file
}

// Stages run in topological order. Each records only its direct blockers.
export function check(file) {
  const results = {}
  for (const {id, deps, label} of nodes) {
    if (!deps.length) {
      const name = file.bindings[id]
      const sprite = file.sprites[name]
      const failure = !sprite ? 'missing' : sprite.role !== id ? 'wrong role' : null
      results[id] = {state:failure ? 'fail' : 'pass', detail: failure
        ? `${label} → "${name}" (${failure})`
        : `${label} → "${name}"`}
    } else {
      const waiting = deps.filter(k => results[k].state !== 'pass')
      results[id] = {state: waiting.length ? 'blocked' : 'pass', detail: waiting.length
        ? `${label} needs ${waiting.join(' + ')}`
        : `${label} built from ${deps.join(' + ')}`}
    }
  }
  return results
}

export const serialize = file => JSON.stringify(file,null,2) + '\n'

// Both supported repairs change exactly one line. Keep three lines of context.
function diff(before, after) {
  const a = serialize(before).trimEnd().split('\n')
  const b = serialize(after).trimEnd().split('\n')
  const at = a.findIndex((line, i) => line !== b[i])
  if (at < 0 || a.length !== b.length || a.some((line,i) => i !== at && line !== b[i])) {
    throw new Error('Expected a one-line fix')
  }
  const start = Math.max(0, at-3)
  const end = Math.min(a.length, at+4)
  const range = `${start+1},${end-start}`
  const context = lines => lines.map(line => ' ' + line)
  const patch = [
    '--- a/starling.json', '+++ b/starling.json', `@@ -${range} +${range} @@`,
    ...context(a.slice(start,at)), '-'+a[at], '+'+b[at], ...context(a.slice(at+1,end)), ''
  ].join('\n')
  return {patch, line:at+1, minus:a[at], plus:b[at]}
}

export function analyze(fault, fix, applied) {
  const original = fixture(fault)
  const candidate = fixture(fault, fix)
  const file = applied ? candidate : original
  const results = check(file)
  const other = fault === 'ship' ? 'sky' : 'ship'
  // Verify the checker also catches a valid sprite used in the wrong place.
  const bad = {...file, bindings:{...file.bindings, [fault]:file.bindings[other]}}
  const rejected = check(bad).release.state === 'blocked'
  const count = state => Object.values(results).filter(r => r.state === state).length
  return {
    fault, fix, applied, original, file, results, rejected, other,
    blocked:count('blocked'), passed:count('pass'), failed:count('fail'),
    ...diff(original,candidate)
  }
}
