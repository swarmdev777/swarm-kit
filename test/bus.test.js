import test from 'node:test'
import assert from 'node:assert/strict'
import {createBus} from '../src/bus.js'

test('patterns match whole words',()=>{
  const bus = createBus(), got = {}
  const table = {'a.b':['a.b'],'a.*':['a.b','a.c'],'*.b':['a.b'],'a.**':['a.b','a.c','a.b.c'],'**':['a','a.b','a.c','a.b.c','ab.c'],'a.*.c':['a.b.c']}
  for (const p of Object.keys(table)) { got[p] = []; bus.subscribe(p,m => got[p].push(m.topic)) }
  for (const t of ['a','a.b','a.c','a.b.c','ab.c']) bus.publish(t)
  assert.deepEqual(got,table)
})
test('a stopped listener hears nothing, whether by call or by signal',()=>{
  const bus = createBus(), end = new AbortController(); let n = 0
  const stop = bus.subscribe('x',() => n++); bus.subscribe('x',() => n++,{signal:end.signal})
  bus.publish('x'); stop(); end.abort(); bus.publish('x'); assert.equal(n,2); assert.equal(bus.listeners,0)
})
test('late listeners can catch up',()=>{
  const bus = createBus({history:3}), got = []
  for (let i = 1; i <= 5; i++) bus.publish(i%2 ? 'odd' : 'even',i)
  bus.subscribe('odd',m => got.push(m.data),{replay:5}); assert.deepEqual(got,[3,5]); assert.deepEqual(bus.history().map(m => m.n),[3,4,5])
})
test('next waits for the message that fits',async()=>{
  const bus = createBus(), p = bus.next('job.*',{where:m => m.data > 1})
  bus.publish('job.a',1); bus.publish('job.b',2); assert.equal((await p).topic,'job.b'); assert.equal(bus.listeners,0)
  const stop = new AbortController(), gone = bus.next('never',{signal:stop.signal}); stop.abort(); await assert.rejects(gone); assert.equal(bus.listeners,0)
})
test('a broken listener is reported and does not stop the others',async()=>{
  const bus = createBus(), before = process.listeners('uncaughtException'); process.removeAllListeners('uncaughtException')
  const caught = new Promise(r => process.once('uncaughtException',r)); let heard = false
  bus.subscribe('x',() => { throw new Error('broken') }); bus.subscribe('x',() => { heard = true }); bus.publish('x')
  assert.ok(heard); assert.equal((await caught).message,'broken'); before.forEach(l => process.on('uncaughtException',l))
})
test('messages are numbered and frozen, and bad names are refused',()=>{
  const bus = createBus(), m = bus.publish('a',1); assert.equal(m.n,1); assert.throws(() => { m.n = 5 },TypeError)
  for (const t of ['','a..b','a.*','a b']) assert.throws(() => bus.publish(t),/topic/); for (const p of ['','a..b','**.a','a*']) assert.throws(() => bus.subscribe(p,() => {}),/pattern/)
})
