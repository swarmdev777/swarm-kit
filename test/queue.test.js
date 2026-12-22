import test from 'node:test'
import assert from 'node:assert/strict'
import {createQueue} from '../src/queue.js'

const wait = ms => new Promise(r => setTimeout(r,ms))
test('jobs run in order, higher priorities first, and each promise gets its result',async()=>{
  const ran = [], q = createQueue({concurrency:1,work:async n => { ran.push(n); return n*2 }})
  const all = [q.add(1),q.add(2),q.add(3,{priority:5}),q.add(4,{priority:5}),q.add(5,{priority:9})]
  assert.deepEqual(await Promise.all(all),[2,4,6,8,10]); assert.deepEqual(ran,[5,3,4,1,2])
})
test('never more at once than allowed',async()=>{
  let now = 0, peak = 0
  const q = createQueue({concurrency:3,work:async () => { peak = Math.max(peak,++now); await wait(3); now-- }})
  for (let i = 0; i < 20; i++) q.add(i)
  await q.idle(); assert.equal(peak,3); assert.equal(q.running+q.waiting,0)
})
test('one failure stays with its own job',async()=>{
  const q = createQueue({work:async n => { if (n === 2) throw new Error('two'); return n }})
  const out = await Promise.allSettled([1,2,3].map(n => q.add(n)))
  assert.deepEqual(out.map(o => o.value ?? o.reason.message),[1,'two',3])
})
test('pause holds new work back and lets running work finish',async()=>{
  const ran = [], q = createQueue({concurrency:1,work:async n => { ran.push(n); await wait(8) }})
  q.add(1); q.add(2); await wait(2); q.pause(); await wait(20)
  assert.deepEqual(ran,[1]); assert.equal(q.waiting,1); q.resume(); await q.idle(); assert.deepEqual(ran,[1,2])
})
test('a job can be cancelled while it waits or runs',async()=>{
  let told = false
  const q = createQueue({concurrency:1,work:(n,{signal}) => new Promise(done => { signal.addEventListener('abort',() => { told = true }); setTimeout(done,n) })})
  const running = q.add(5000), waiting = q.add(1), last = q.add(1)
  await wait(3); assert.equal(waiting.cancel(),true); assert.equal(running.cancel(),true)
  await assert.rejects(waiting,{name:'AbortError'}); await assert.rejects(running,{name:'AbortError'}); await last
  assert.ok(told); assert.equal(last.cancel(),false)
})
test('events carry the counts, and clear empties the line',async()=>{
  const seen = [], q = createQueue({concurrency:1,work:async n => n,onEvent:e => seen.push([e.item,e.status,e.waiting,e.running])})
  const jobs = ['a','b','c'].map(n => q.add(n)); q.clear(); const out = await Promise.allSettled(jobs)
  assert.ok(out.every(o => o.status === 'rejected')); assert.deepEqual(seen.at(-1),['c','cancelled',0,0])
  await q.add('d'); assert.deepEqual(seen.slice(-3).map(e => e[1]),['waiting','running','done'])
})
test('a job may add more jobs, and idle waits for them',async()=>{
  const ran = [], q = createQueue({work:async n => { ran.push(n); if (n < 5) q.add(n+1) }})
  q.add(1); await q.idle(); assert.deepEqual(ran,[1,2,3,4,5]); await q.idle()
})
test('bad options are refused',()=>{ assert.throws(() => createQueue({}),/work/); assert.throws(() => createQueue({work(){},concurrency:0}),RangeError) })
