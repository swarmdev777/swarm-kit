import test from 'node:test'
import assert from 'node:assert/strict'
import {connect as createCrew} from '../src/crew.js'

const wait = ms => new Promise(r => setTimeout(r,ms))
function stage(still=false) {
  const cues = []
  return {cues, still:()=>still, clear(){}, play(cue, signal) {
    cues.push({...cue,signal})
    return still ? Promise.resolve() : wait(5)
  }}
}
const verbs = s => s.cues.map(c => c.actor+' '+c.verb)

test('at pace 0 the show adds no delay and still carries the real value',async()=>{
  const s = stage()
  const crew = createCrew([{id:'a',at:'x',to:'y',run:()=>42},{id:'b',needs:['a'],run:({deps})=>deps.a+1}],s,{pace:0})
  const began = performance.now(), {values,work} = await crew.run()
  assert.ok(performance.now()-began < 100)
  assert.equal(values.b,43)
  const carry = s.cues.find(c=>c.verb==='carry')
  assert.deepEqual([carry.from,carry.to,carry.value],['x','y','42'])
  assert.deepEqual(Object.keys(work),['a','b'])
})

test('pace stretches a quick task and work reports only the task time',async()=>{
  const crew = createCrew([{id:'a',at:'x',run:()=>1}],stage(),{pace:.2})
  const {events,work} = await crew.run()
  assert.ok(events.at(-1).ms >= 290)
  assert.ok(work.a < 50)
})

test('slow work is not made slower',async()=>{
  const crew = createCrew([{id:'a',at:'x',run:()=>wait(350)}],stage(),{pace:.2})
  assert.ok((await crew.run()).events.at(-1).ms < 450)
})

test('nobody watching means no waiting',async()=>{
  const began = performance.now()
  assert.equal((await createCrew([{id:'a',at:'x',to:'y',run:()=>1}],stage(true),{pace:1}).run()).status,'done')
  assert.ok(performance.now()-began < 100)
})

test('a real failure is shown as one and is never carried',async()=>{
  const s = stage(), seen = []
  const crew = createCrew([{id:'a',at:'x',to:'y',run(){throw Error('no')}},{id:'b',needs:['a'],at:'y',run:()=>1},{id:'c',run:()=>3}],s,
    {pace:0,onEvent:e=>seen.push([e.id,e.status,e.value,e.error?.message])})
  const {status,states} = await crew.run()
  assert.equal(status,'failed')
  assert.equal(states.b,'blocked')
  assert.deepEqual(verbs(s),['a mark','a fail'])
  assert.deepEqual(seen.find(e=>e[1]==='failed'),['a','failed',undefined,'no'])
  assert.deepEqual(seen.find(e=>e[1]==='done'),['c','done',3,undefined])
})

test('a new run ends the old show and only the new result counts',async()=>{
  const s = stage()
  const crew = createCrew([{id:'a',at:'x',to:'y',async run({input}){if(input===1)await wait(60);return input}}],s,{pace:0})
  const first = crew.run({a:1})
  await wait(10)
  const second = await crew.run({a:2})
  assert.equal((await first).status,'cancelled')
  assert.equal(second.values.a,2)
  await wait(80)
  assert.ok(s.cues[0].signal.aborted)
  assert.deepEqual(s.cues.filter(c=>c.verb==='carry').map(c=>c.value),['2'])
})

test('unchanged tasks are reused without a performance',async()=>{
  const s = stage()
  const crew = createCrew([{id:'a',at:'x',run:()=>1},{id:'b',at:'y',run:()=>2}],s,{pace:0})
  await crew.run({a:1,b:1})
  s.cues.length = 0
  const {states,work} = await crew.run({a:1,b:2})
  assert.deepEqual(states,{a:'reused',b:'done'})
  assert.deepEqual(verbs(s),['b mark'])
  assert.deepEqual(Object.keys(work),['b'])
})

test('rejects a bad dial and an unknown input without stopping the current run',async()=>{
  assert.throws(()=>createCrew([{id:'a',run(){}}],stage(),{pace:2}),/pace/)
  const crew = createCrew([{id:'a',run:()=>wait(20)}],stage(),{pace:0})
  const going = crew.run()
  await assert.rejects(crew.run({z:1}),/Unknown input/)
  assert.equal((await going).status,'done')
})
