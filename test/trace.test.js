import test from 'node:test'
import assert from 'node:assert/strict'
import {spans, criticalPath, measure, toText, toMermaid} from '../src/trace.js'
import {createWorkflow} from '../src/workflow.js'

const e = (id,status,ms) => ({id,actor:'',status,ms})
const tasks = [{id:'a'},{id:'b'},{id:'c',needs:['a','b']},{id:'d',needs:['c']}]
const events = [e('a','running',0),e('b','running',0),e('a','done',10),e('b','done',40),e('c','running',40),e('c','failed',70),e('d','blocked',70)]
test('events become spans',()=>assert.deepEqual(spans(events).map(s => [s.id,s.start,s.end,s.status]),[['a',0,10,'done'],['b',0,40,'done'],['c',40,70,'failed'],['d',70,70,'blocked']]))
test('the longest chain follows the task that finished last',()=>assert.deepEqual(criticalPath(tasks,events).map(s => s.id),['b','c']))
test('totals',()=>assert.deepEqual(measure(events),{elapsed:70,busy:80,peak:2,speedup:80/70}))
test('an unfinished task ends with the last event, and no events are fine',()=>{
  assert.equal(spans([e('a','running',5),e('b','running',9)])[0].end,9); assert.deepEqual(measure([]),{elapsed:0,busy:0,peak:0,speedup:1}); assert.deepEqual(criticalPath([],[]),[]); assert.equal(toText([]),'')
})
test('bars stay inside their width and in proportion',()=>{
  const lines = toText(events,{width:70}).split('\n'); assert.equal(lines.length,4); assert.equal(lines[1].match(/█/g).length,40); assert.equal(lines[2].indexOf('▒'),3+40); assert.match(lines[2],/30 ms failed$/)
})
test('Mermaid text survives awkward names',()=>{
  const text = toMermaid([{id:'a"]<b>'},{id:'x',needs:['a"]<b>']}],{x:'done'}); assert.ok(text.includes('n0["a ]')); assert.ok(text.includes('n0 --> n1')); assert.ok(text.includes('n1["x"]:::done')); assert.ok(!/[<>]b/.test(text.replace(/-->/g,'')))
})
test('a real run is explained by its longest chain',async()=>{
  const nap = ms => () => new Promise(r => setTimeout(r,ms)), list = [{id:'quick',run:nap(5)},{id:'slow',run:nap(40)},{id:'end',needs:['quick','slow'],run:nap(20)}]
  const {events} = await createWorkflow(list).run(), path = criticalPath(list,events)
  assert.deepEqual(path.map(s => s.id),['slow','end']); assert.ok(Math.abs(path.reduce((n,s) => n+s.end-s.start,0)-measure(events).elapsed) <= 5)
})
