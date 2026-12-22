import test from 'node:test'
import assert from 'node:assert/strict'
import {createScreen} from '../src/screen.js'

const burst = {id:'burst',when:s => s.count >= 3,say:s => s.count+' events'}
test('a rule reports when it starts to hold, once',()=>{
  const s = createScreen({window:100,rules:[burst]}), out = [0,10,20,30,40].map(t => s.push({key:'a',t}).length)
  assert.deepEqual(out,[0,0,1,0,0]); assert.deepEqual(s.active('a'),['burst'])
})
test('it can fire again after it stopped holding',()=>{
  const s = createScreen({window:100,rules:[burst]})
  const alerts = [0,10,20,300,310,320].flatMap(t => s.push({key:'a',t}))
  assert.deepEqual(alerts.map(a => [a.rule,a.t,a.note]),[['burst',20,'3 events'],['burst',320,'3 events']])
})
test('a cooldown holds back a quick second alert',()=>{
  const s = createScreen({window:100,rules:[{...burst,cooldown:1000}]})
  assert.equal([0,10,20,300,310,320].flatMap(t => s.push({key:'a',t})).length,1)
  assert.equal([1500,1510,1520].flatMap(t => s.push({key:'a',t})).length,1)
})
test('streams do not mix',()=>{
  const s = createScreen({window:100,rules:[burst]})
  assert.equal(['a','b','a','b'].flatMap((key,t) => s.push({key,t})).length,0)
  assert.equal(s.stats('a').count,2); assert.deepEqual(s.keys(),['a','b']); assert.equal(s.stats('none'),null)
})
test('the statistics match a direct calculation over the window',()=>{
  const s = createScreen({window:50}), all = []
  for (let i = 0; i < 300; i++) {
    const e = {key:'k',t:i*7%311+i,value:(i*37%23)-11,actor:'p'+i%5}
    all.push(e); s.push(e)
    const now = Math.max(...all.map(x => x.t)), w = all.filter(x => x.t > now-50).sort((a,b) => a.t-b.t), got = s.stats('k')
    assert.equal(got.count,w.length)
    assert.equal(got.sum,w.reduce((n,x) => n+x.value,0))
    assert.equal(got.max,Math.max(...w.map(x => x.value))); assert.equal(got.actors,new Set(w.map(x => x.actor)).size)
  }
})
test('one busy actor shows up as leader and share',()=>{
  const s = createScreen()
  for (const [actor,value] of [['x',8],['y',1],['z',1]]) s.push({key:'a',t:1,value,actor})
  const {leader,share,actors} = s.stats('a')
  assert.deepEqual([leader,share,actors],['x',.8,3])
})
test('late events are sorted in, and too late ones are dropped',()=>{
  const s = createScreen({window:100})
  for (const [t,value] of [[200,3],[150,1],[180,2],[50,9]]) s.push({key:'a',t,value})
  assert.deepEqual([s.stats('a').first,s.stats('a').last,s.stats('a').count],[1,3,3])
})
test('time passes for quiet streams',()=>{
  const s = createScreen({window:100,rules:[burst,{id:'quiet',when:x => x.count === 1}]})
  ;[0,10,90].forEach(t => s.push({key:'a',t}))
  assert.deepEqual(s.advance(120).map(a => a.rule),['quiet']); assert.deepEqual(s.active('a'),['quiet'])
  assert.deepEqual(s.advance(500),[]); assert.equal(s.stats('a').count,0); assert.deepEqual(s.active('a'),[])
})
test('a stream cannot grow without bound',()=>{
  const s = createScreen({window:1e9,limit:50})
  for (let t = 0; t < 500; t++) s.push({key:'a',t})
  assert.equal(s.stats('a').count,50); assert.equal(s.forget('a'),true); assert.equal(s.stats('a'),null)
})
test('bad events and rules are refused',()=>{
  assert.throws(()=>createScreen({window:0}),RangeError); assert.throws(()=>createScreen({rules:[{id:'x'}]}),/when/)
  assert.throws(()=>createScreen({rules:[burst,burst]}),/Duplicate/)
  const s = createScreen()
  for (const bad of [{t:1},{key:'a'},{key:'a',t:1,value:'3'},{key:'a',t:NaN}]) assert.throws(()=>s.push(bad),TypeError)
})
