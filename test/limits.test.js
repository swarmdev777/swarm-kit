import test from 'node:test'
import assert from 'node:assert/strict'
import {retry, timeout, rateLimit, pause} from '../src/limits.js'

const flaky = fails => { let n = 0; return async () => { if (n++ < fails) throw new Error('try '+n); return n } }
test('retry returns the first success and says what went wrong before',async()=>{
  const seen = []
  assert.equal(await retry(flaky(2),{delay:1,onRetry:e => seen.push([e.attempt,e.error.message,e.ms])}),3)
  assert.deepEqual(seen,[[1,'try 1',1],[2,'try 2',2]])
})
test('retry gives up with the last error',async()=>{ await assert.rejects(retry(flaky(9),{times:3,delay:1}),/try 3/) })
test('an error can refuse another try, and so can the caller',async()=>{
  let n = 0
  await assert.rejects(retry(() => { n++; throw Object.assign(new Error('403'),{retry:false}) },{delay:1})); assert.equal(n,1)
  n = 0; await assert.rejects(retry(() => { n++; throw new Error('404') },{delay:1,when:e => e.message !== '404'})); assert.equal(n,1)
})
test('waits double, stay under the longest and vary within the jitter',async()=>{
  const waits = [], go = more => retry(flaky(5),{times:6,delay:2,longest:9,onRetry:e => waits.push(e.ms),...more})
  await go(); assert.deepEqual(waits,[2,4,8,9,9]); waits.length = 0
  await go({jitter:.5}); waits.forEach((w,i) => { const base = Math.min(9,2*2**i); assert.ok(w >= base/2 && w <= base*1.5) })
})
test('an abort ends the waiting between two tries',async()=>{
  const stop = new AbortController(), began = performance.now()
  setTimeout(() => stop.abort(new Error('enough')),15)
  await assert.rejects(retry(flaky(9),{delay:5000,signal:stop.signal}),/enough/); assert.ok(performance.now()-began < 500)
})
test('timeout passes quick results on and stops slow ones',async()=>{
  assert.equal(await timeout(async () => 7,50),7)
  let told
  await assert.rejects(timeout(signal => { signal.addEventListener('abort',() => { told = signal.reason.name }); return new Promise(() => {}) },10),{name:'TimeoutError'})
  assert.equal(told,'TimeoutError')
})
test('timeout hands an outer abort on, and errors come through',async()=>{
  const stop = new AbortController(); setTimeout(() => stop.abort(),5)
  await assert.rejects(timeout(() => new Promise(() => {}),5000,{signal:stop.signal}),{name:'AbortError'})
  await assert.rejects(timeout(() => { throw new Error('mine') },50),/mine/); await assert.rejects(timeout(() => 1,0),RangeError)
})
test('a rate limit lets a burst through and then keeps the pace, in order',async()=>{
  const gate = rateLimit({every:20,burst:2}), began = performance.now(), times = [], order = []
  await Promise.all([1,2,3,4].map(n => gate.take().then(() => { times.push(performance.now()-began); order.push(n) })))
  assert.deepEqual(order,[1,2,3,4]); assert.ok(times[1] < 15); assert.ok(times[2] >= 18 && times[3] >= 38,times.join())
})
test('someone who leaves the line does not use a permit',async()=>{
  const gate = rateLimit({every:25}), stop = new AbortController()
  await gate.take()
  const gone = gate.take(stop.signal), after = gate.take()
  stop.abort(); await assert.rejects(gone); const began = performance.now(); await after
  assert.ok(performance.now()-began < 60); assert.equal(gate.free,0)
})
test('a full bucket does not save up more than its size',()=>{
  let now = 0
  const gate = rateLimit({every:10,burst:3,clock:() => now})
  now = 10_000; assert.equal(gate.free,3)
  assert.throws(() => rateLimit({every:0}),RangeError)
})
test('a pause can be cut short',async()=>{ const stop = new AbortController(); const p = pause(9999,stop.signal); stop.abort(); await assert.rejects(p,{name:'AbortError'}) })
