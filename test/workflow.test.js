import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createWorkflow} from '../src/workflow.js'

const task = (id,needs=[],run=()=>id)=>({id,needs,run})
function latch(){
  let release
  const wait=new Promise(resolve=>release=resolve)
  return {wait,release}
}

test('compiles out of order and runs independent tasks before the join', async()=>{
  const gate=latch()
  const flow=createWorkflow([
    task('sum',['a','b'],({deps})=>deps.a+deps.b),
    task('a',[],async()=>{await gate.wait;return 3}),
    task('b',[],()=>{gate.release();return 9})
  ])
  const pass=await flow.run()
  assert.equal(pass.values.sum,12)
  assert.deepEqual(pass.events.filter(e=>e.status==='running').map(e=>e.id),['a','b','sum'])
  assert.deepEqual(pass.states,{a:'done',b:'done',sum:'done'})
})

test('respects actor and concurrency bounds without stalling another actor',async()=>{
  const gate=latch(),starts=[]
  let running=0,peak=0
  const flow=createWorkflow(['Kim','kim','Jean','Alex'].map((actor,i)=>({
    id:String(i),actor,async run(){
      starts.push(i)
      peak=Math.max(peak,++running)
      if (i===0) await gate.wait
      if (i===2) gate.release()
      running--
    }
  })),{concurrency:2})
  assert.equal((await flow.run()).status,'done')
  assert.equal(peak,2)
  assert.deepEqual(starts.slice(0,2),[0,2])
})

test('isolates failures, skips dependents and lets an independent task finish',async()=>{
  const cause=new Error('bad trace')
  const flow=createWorkflow([task('a',[],()=>{throw cause}),task('b',['a']),task('c',['b']),task('d')])
  const pass=await flow.run()
  assert.equal(pass.status,'failed')
  assert.equal(pass.errors.a,cause)
  assert.deepEqual(pass.states,{a:'failed',b:'blocked',c:'blocked',d:'done'})
  assert.deepEqual(pass.values,{d:'d'})
})

test('only changed branches rerun, force bypasses reuse and failures do not poison it',async()=>{
  const flow=createWorkflow([
    task('a',[],({input})=>{if(input<0)throw Error('negative');return Math.floor(input)}),
    task('b'),task('sum',['a','b'])
  ],{reuse:true})
  await flow.run({a:1})
  assert.equal((await flow.run({a:-1})).status,'failed')
  assert.deepEqual((await flow.run({a:1})).states,{a:'reused',b:'reused',sum:'reused'})
  assert.deepEqual((await flow.run({a:1.1})).states,{a:'done',b:'reused',sum:'done'})
  assert.deepEqual((await flow.run({a:1.1},{force:true})).states,{a:'done',b:'done',sum:'done'})
})

test('a new pass cancels stale work without waiting for a slow handler',async()=>{
  const gate=latch(),ready=latch()
  let signal
  const flow=createWorkflow([task('a',[],async ctx=>{
    if(ctx.input==='old'){signal=ctx.signal;ready.release();await gate.wait}
    return ctx.input
  }),task('b',['a'])],{reuse:true})
  const before=flow.run({a:'old'})
  await ready.wait
  const after=flow.run({a:'new'})
  assert.equal(signal.aborted,true)
  assert.deepEqual((await before).states,{a:'cancelled',b:'cancelled'})
  assert.equal((await after).values.a,'new')
  gate.release()
  assert.equal((await flow.run({a:'new'})).states.a,'reused')
})

test('abort before launch, from the observer, or during the pass',async()=>{
  const flow=createWorkflow([task('a'),task('b',['a'])])
  const stop=new AbortController()
  stop.abort()
  assert.equal((await flow.run({},{signal:stop.signal})).status,'cancelled')
  const result=await flow.run({},{onEvent:e=>{if(e.status==='running')flow.cancel()}})
  assert.deepEqual(result.states,{a:'cancelled',b:'cancelled'})
  const second=new AbortController()
  const run=flow.run({},{signal:second.signal})
  second.abort()
  assert.equal((await run).status,'cancelled')
  assert.equal((await flow.run()).status,'done')
})

test('rejects invalid graphs and unknown inputs before starting tasks',async()=>{
  assert.throws(()=>createWorkflow([task('a'),task('a')]),/Duplicate/)
  assert.throws(()=>createWorkflow([task('a',['b'])]),/Unknown dependency/)
  assert.throws(()=>createWorkflow([task('a',['b']),task('b',['a'])]),/cycle/)
  assert.throws(()=>createWorkflow([task('a')],{concurrency:0}),/concurrency/)
  await assert.rejects(createWorkflow([task('a')]).run({unknown:4}),/Unknown input/)
})

test('random graphs run every task once, after its dependencies and within the limit',async()=>{
  let seed = 7
  const r = () => (seed = seed*48271%2147483647)/2147483647
  for (let round = 0; round < 40; round++) {
    const n = 2+Math.floor(r()*12), limit = 1+Math.floor(r()*4), done = new Set(), ran = []
    let now = 0
    const tasks = Array.from({length:n},(_,i)=>({id:'t'+i,needs:Array.from({length:i},(_,k)=>'t'+k).filter(()=>r()<.3),async run({deps}){
      assert.ok(++now<=limit)
      for (const id of tasks[i].needs) assert.ok(done.has(id))
      assert.deepEqual(Object.keys(deps),tasks[i].needs)
      await new Promise(x=>setTimeout(x,r()*2));now--;done.add('t'+i);ran.push(i)
    }}))
    const {status} = await createWorkflow([...tasks].reverse(),{concurrency:limit}).run()
    assert.equal(status,'done');assert.equal(ran.length,n);assert.equal(new Set(ran).size,n)
  }
})
test('a failure blocks exactly the tasks that depend on it',async()=>{
  let seed = 11
  const r = () => (seed = seed*48271%2147483647)/2147483647
  for (let round = 0; round < 40; round++) {
    const n = 3+Math.floor(r()*10), bad = Math.floor(r()*n), needs = Array.from({length:n},(_,i)=>Array.from({length:i},(_,k)=>k).filter(()=>r()<.35))
    const hit = new Set([bad])
    needs.forEach((list,i)=>{if(list.some(k=>hit.has(k)))hit.add(i)})
    const {states} = await createWorkflow(needs.map((list,i)=>task('t'+i,list.map(k=>'t'+k),()=>{if(i===bad)throw Error('x')}))).run()
    for (let i = 0; i < n; i++) assert.equal(states['t'+i],i===bad?'failed':hit.has(i)?'blocked':'done')
  }
})
