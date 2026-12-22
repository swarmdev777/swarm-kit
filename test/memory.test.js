import test from 'node:test'
import assert from 'node:assert/strict'
import {createMemory, tokens} from '../src/memory.js'

const docs = [
  {id:'a',title:'Moth care',text:'Moths rest by day. A moth drinks nectar at night.'},
  {id:'b',title:'Lamps',text:'Porch lamps confuse a moth and many other insects.'},
  {id:'c',title:'Bread',text:'Flour, water, salt and time.'}
]
test('the best match comes first and unrelated pages stay out',()=>{
  const hits = createMemory(docs).search('moth night')
  assert.deepEqual(hits.map(h => h.id),['a','b']); assert.deepEqual(hits[0].matched,['moth','night'])
})
test('a title word outranks the same word in a text',()=>{
  const m = createMemory([{id:1,title:'x',text:'salt and pepper'},{id:2,title:'salt',text:'and pepper x'}])
  assert.deepEqual(m.search('salt').map(h => h.id),[2,1])
})
test('a rare word weighs more than a common one',()=>{
  const m = createMemory([...Array(8)].map((_,i) => ({id:i,text:i === 5 ? 'common rare' : 'common common'})))
  assert.equal(m.search('common rare')[0].id,5)
})
test('adding an id again replaces it, and removing leaves nothing behind',()=>{
  const m = createMemory(docs)
  m.add({id:'c',title:'Bread',text:'Rye only.'})
  assert.equal(m.size,3); assert.equal(m.search('flour').length,0); assert.equal(m.search('rye')[0].id,'c')
  assert.equal(m.remove('c'),true); assert.equal(m.remove('c'),false); assert.equal(m.search('rye').length,0)
})
test('an index after many edits scores like a fresh one',()=>{
  const words = 'ant bee cat dog elk fox gnu hen'.split(' '), text = n => Array.from({length:3+n%7},(_,i) => words[(n*7+i*i)%8]).join(' ')
  const used = createMemory()
  for (let i = 0; i < 60; i++) used.add({id:i%20,text:text(i)})
  for (let i = 0; i < 20; i += 3) used.remove(i)
  const fresh = createMemory(used.toJSON())
  for (const q of ['ant','bee fox','elk gnu hen','dog dog']) assert.deepEqual(
    used.search(q,{limit:99}).map(h => [h.id,h.score.toFixed(9)]),fresh.search(q,{limit:99}).map(h => [h.id,h.score.toFixed(9)]),q)
})
test('every hit contains a search word, and every page with one is a hit',()=>{
  const m = createMemory(docs)
  for (const word of new Set(docs.flatMap(d => tokens(d.title+' '+d.text))))
    assert.deepEqual(m.search(word).map(h => h.id).sort(),docs.filter(d => tokens(d.title+' '+d.text).includes(word)).map(d => d.id),word)
})
test('the excerpt shows where the words meet',()=>{
  const text = 'filler '.repeat(80)+'the copper kettle sings '+'filler '.repeat(80)+'copper'
  const [hit] = createMemory([{id:1,text}]).search('copper kettle')
  assert.match(hit.excerpt,/copper kettle/); assert.ok(hit.excerpt.length < 190); assert.ok(hit.excerpt.startsWith('…'))
})
test('limit, filter, extra fields and other scripts',()=>{
  const m = createMemory([...docs,{id:'d',text:'Місто спить',lang:'uk'}])
  assert.equal(m.search('moth',{limit:1}).length,1)
  assert.deepEqual(m.search('moth',{filter:d => d.id !== 'a'}).map(h => h.id),['b'])
  assert.equal(m.search('місто')[0].doc.lang,'uk'); assert.equal(m.get('d').lang,'uk'); assert.equal(m.get('zz'),undefined)
})
test('empty questions and empty memories are fine',()=>{
  assert.deepEqual(createMemory().search('x'),[]); assert.deepEqual(createMemory(docs).search('  ?! '),[])
  assert.throws(()=>createMemory([{text:'x'}]),/id/)
})
