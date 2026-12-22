// Turns a plan written as data into tasks. A plan can only name tools that you
// registered, so it may come from a file, a form or a language model.
//   {steps:[{id:'a', tool:'read', with:{path:'x'}}, {id:'b', tool:'count', with:{text:'${a.body}'}}]}
const reference = /\$\{([\w-]+)((?:\.[\w-]+)*)\}/g
const each = (value, act) => typeof value === 'string' ? act(value) : value && typeof value === 'object' ? Object.values(value).forEach(v => each(v,act)) : undefined
const own = (object, key) => object !== null && object !== undefined && Object.hasOwn(Object(object),key) ? object[key] : undefined

function fill(value, deps) {
  if (typeof value === 'string') {
    const look = (id, path) => path.split('.').filter(Boolean).reduce(own,deps[id])
    // A string that is only a reference keeps the type of the result.
    const whole = value.match(/^\$\{([\w-]+)((?:\.[\w-]+)*)\}$/)
    if (whole) return look(whole[1],whole[2])
    return value.replace(reference,(_,id,path) => { const v = look(id,path); return typeof v === 'string' ? v : JSON.stringify(v) ?? '' })
  }
  if (Array.isArray(value)) return value.map(v => fill(v,deps))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k,v]) => [k,fill(v,deps)]))
  return value
}
function uses(step) {
  const ids = new Set(step.needs ?? [])
  each(step.with,text => { for (const [,id] of text.matchAll(reference)) ids.add(id) })
  return [...ids]
}

// Every problem at once, in words that can go back to whoever wrote the plan.
export function checkPlan(plan, tools, {most=50}={}) {
  const problems = [], steps = plan?.steps
  if (!Array.isArray(steps) || !steps.length) return ['The plan has no steps']
  if (steps.length > most) return ['The plan has '+steps.length+' steps, at most '+most+' are allowed']
  const ids = new Set()
  for (const [i,step] of steps.entries()) {
    const name = typeof step?.id === 'string' && /^[\w-]+$/.test(step.id) ? step.id : null
    if (!name) { problems.push('Step '+(i+1)+' needs an id made of letters, digits, _ or -'); continue }
    if (ids.has(name)) problems.push('Two steps are called '+name)
    ids.add(name)
    if (!Object.hasOwn(tools,step.tool ?? '')) problems.push(name+' uses the unknown tool '+step.tool)
    else for (const key of tools[step.tool].requires ?? []) if (own(step.with,key) === undefined) problems.push(name+' does not say '+key+' for '+step.tool)
    if (step.needs !== undefined && !(Array.isArray(step.needs) && step.needs.every(n => typeof n === 'string'))) problems.push(name+' has needs that are not a list of ids')
  }
  if (problems.length) return problems
  const needs = new Map(steps.map(s => [s.id,uses(s)]))
  for (const [id,list] of needs) for (const need of list) if (!ids.has(need)) problems.push(id+' needs the unknown step '+need)
  if (problems.length) return problems
  const state = new Map()
  const visit = (id, trail) => {
    if (state.get(id) === 'done') return
    if (state.get(id)) { problems.push('Steps wait for each other: '+[...trail.slice(trail.indexOf(id)),id].join(', ')); return }
    state.set(id,'open'); needs.get(id).forEach(n => visit(n,[...trail,id])); state.set(id,'done')
  }
  ids.forEach(id => visit(id,[]))
  return problems
}

export function compilePlan(plan, tools, options) {
  const problems = checkPlan(plan,tools,options)
  if (problems.length) throw Object.assign(new Error(problems.join('. ')),{problems})
  return plan.steps.map(step => {
    const {run, ...look} = tools[step.tool]
    return {...look,id:step.id,actor:step.actor ?? look.actor ?? step.tool,needs:uses(step),
      run:({deps,signal,input}) => run(fill(step.with ?? {},deps),{id:step.id,signal,input})}
  }).map(({requires, ...task}) => task)
}
