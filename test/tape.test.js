import test from 'node:test'
import assert from 'node:assert/strict'
import {createTape, playTape} from '../src/tape.js'

function sample() { let now = 100; const tape = createTape({clock:()=>now}); for (const [at,name] of [[100,'a'],[130,'b'],[160,'c']]) { now = at; tape.record({name}) } return tape }
test('times start at zero and survive JSON',async()=>{
  const saved = JSON.parse(JSON.stringify(sample())), seen = []
  assert.deepEqual(saved.events.map(e => e.at),[0,30,60])
  assert.equal(await playTape(saved,(e,at) => { seen.push([e.name,at]) },{speed:10}),true)
  assert.deepEqual(seen,[['a',0],['b',30],['c',60]])
})
test('speed changes the length',async()=>{
  const time = async speed => { const t = performance.now(); await playTape(sample(),()=>{},{speed}); return performance.now()-t }
  assert.ok(await time(1) >= 58); assert.ok(await time(10) < 40)
})
test('long gaps can be cut',async()=>{
  const began = performance.now()
  await playTape({version:1,events:[{at:0,event:1},{at:60000,event:2}]},()=>{},{longest:20})
  assert.ok(performance.now()-began < 300)
})
test('a slow handler does not push the rest back',async()=>{
  const began = performance.now()
  await playTape(sample(),()=>new Promise(r => setTimeout(r,25)))
  assert.ok(performance.now()-began < 110)
})
test('an abort stops between events',async()=>{
  const stop = new AbortController(), seen = []
  assert.equal(await playTape(sample(),e => { seen.push(e.name); stop.abort() },{signal:stop.signal}),false)
  assert.deepEqual(seen,['a'])
})
test('a recorded event does not change with its source',()=>{
  const tape = createTape(), event = {n:1}
  tape.record(event); event.n = 2
  assert.equal(tape.toJSON().events[0].event.n,1); assert.equal(tape.length,1); tape.clear(); assert.equal(tape.length,0)
})
test('the limit drops the oldest events, and other files are refused',async()=>{
  const tape = createTape({limit:3}); for (let i = 0; i < 9; i++) tape.record(i)
  assert.deepEqual(tape.toJSON().events.map(e => e.event),[6,7,8])
  await assert.rejects(playTape({events:[]},()=>{}),/Not a tape/); await assert.rejects(playTape(sample(),()=>{},{speed:0}),/speed/)
})
