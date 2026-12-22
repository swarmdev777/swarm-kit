import test from 'node:test'
import assert from 'node:assert/strict'
import {checkPlan, compilePlan} from '../src/plan.js'
import {createWorkflow} from '../src/workflow.js'

const tools = {give:{requires:['value'],run:({value}) => value},join:{run:({parts}) => parts.join('+')},echo:{actor:'Pim',verb:'type',run:x => x}}
const run = async steps => (await createWorkflow(compilePlan({steps},tools)).run()).values
test('references order the steps and carry values with their type',async()=>{
  const out = await run([{id:'c',tool:'join',with:{parts:['${a.n}','${b}']}},{id:'a',tool:'give',with:{value:{n:3}}},{id:'b',tool:'give',with:{value:'x'}},{id:'d',tool:'echo',with:{whole:'${a}',text:'n=${a.n}, all=${a}, none=[${a.zzz}]'}}])
  assert.equal(out.c,'3+x'); assert.deepEqual(out.d,{whole:{n:3},text:'n=3, all={"n":3}, none=[]'})
})
test('a plan reaches only registered tools and only own properties',async()=>{
  for (const tool of ['constructor','__proto__','toString','eval']) assert.match(checkPlan({steps:[{id:'a',tool}]},tools)[0],/unknown tool/)
  const out = await run([{id:'a',tool:'give',with:{value:{n:1}}},{id:'b',tool:'echo',with:{x:'${a.constructor}',y:'${a.__proto__.polluted}'}}])
  assert.deepEqual(out.b,{x:undefined,y:undefined})
})
test('results are never read as references again',async()=>{
  const out = await run([{id:'s',tool:'give',with:{value:'secret'}},{id:'a',tool:'give',with:{value:'$'+'{s}!'.replace('{s}','{ s }')}},{id:'b',tool:'echo',with:{t:'<${a}>'}}])
  assert.equal(out.b.t,'<${ s }!>')
})
test('all problems are named at once',()=>{
  assert.deepEqual(checkPlan({steps:[{id:'a',tool:'give'},{id:'a',tool:'fly'},{tool:'echo'},{id:'b',tool:'echo',needs:'a'}]},tools),
    ['a does not say value for give','Two steps are called a','a uses the unknown tool fly','Step 3 needs an id made of letters, digits, _ or -','b has needs that are not a list of ids'])
})
test('unknown steps, circles, empty and oversized plans',()=>{
  assert.deepEqual(checkPlan({steps:[{id:'a',tool:'echo',with:{x:'${zz}'}}]},tools),['a needs the unknown step zz'])
  assert.match(checkPlan({steps:[{id:'a',tool:'echo',needs:['b']},{id:'b',tool:'echo',with:{x:['${a}']}}]},tools)[0],/^Steps wait for each other: a, b, a$/)
  assert.equal(checkPlan(null,tools).length,1); assert.equal(checkPlan({steps:[]},tools).length,1)
  assert.match(checkPlan({steps:Array.from({length:60},(_,i) => ({id:'s'+i,tool:'echo'}))},tools)[0],/at most 50/)
})
test('a bad plan throws with its problems, and looks come from the tool',()=>{
  assert.throws(() => compilePlan({steps:[{id:'a',tool:'x'}]},tools),e => e.problems.length === 1)
  const [task] = compilePlan({steps:[{id:'a',tool:'echo'}]},tools); assert.deepEqual([task.actor,task.verb,task.needs],['Pim','type',[]]); assert.ok(!('requires' in task))
})
