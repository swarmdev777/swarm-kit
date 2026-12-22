import test from 'node:test'
import assert from 'node:assert/strict'
import {makeBooks, reconcile} from '../examples/ledger/model.mjs'

test('each kind of payment is recognised, and every cent is accounted for',()=>{
  for (let seed = 1; seed <= 300; seed++) {
    const books = makeBooks(seed), {found,unpaid,unknown} = reconcile(books)
    assert.deepEqual(found.map(f => f.kind).sort(),['amount','parts','reference','reference','short'],'seed '+seed); assert.equal(unpaid.length,1); assert.equal(unknown.length,1)
    const used = found.flatMap(f => f.payments); assert.equal(new Set(used).size,used.length); assert.equal(used.length+unknown.length,books.payments.length)
    for (const f of found) assert.equal(f.payments.reduce((n,id) => n+books.payments.find(p => p.id === id).cents,0),books.invoices.find(i => i.id === f.invoice).cents+f.difference)
  }
})
test('an unclear match is left open',()=>{
  const invoices = [{id:'INV-1',firm:'Gantry',cents:500,day:1}], twice = [1,2].map(n => ({id:'P'+n,text:'Gantry',cents:500,day:2}))
  assert.deepEqual(reconcile({invoices,payments:twice}),{found:[],unpaid:['INV-1'],unknown:['P1','P2']})
})
