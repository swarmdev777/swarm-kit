import test from 'node:test'
import assert from 'node:assert/strict'
import {createScreen} from '../src/screen.js'
import {makeTape, rules, scenarios, LENGTH} from '../examples/signals/market.mjs'

const found = seed => {
  const screen = createScreen({window:20_000,rules}), hits = new Map()
  for (const trade of makeTape(seed)) for (const a of screen.push(trade)) hits.set(a.key,(hits.get(a.key) ?? new Set()).add(a.rule))
  return hits
}
test('the same seed gives the same tape, in time order',()=>{
  const a = makeTape(3)
  assert.deepEqual(a,makeTape(3)); assert.notDeepEqual(a,makeTape(4))
  a.forEach((e,i) => assert.ok(e.t < LENGTH && e.price > 0 && (!i || e.t >= a[i-1].t)))
})
test('the rules find every planted story and stay quiet about the calm names',()=>{
  const wanted = {burst:'burst',whale:'one actor',slide:'slide'}
  for (let seed = 1; seed <= 40; seed++) {
    const hits = found(seed)
    for (const [key,story] of Object.entries(scenarios)) assert.ok(hits.get(key)?.has(wanted[story]),`seed ${seed}: ${key} ${story}, got ${[...hits.get(key) ?? []]}`)
    for (const key of hits.keys()) assert.ok(key in scenarios,`seed ${seed}: false alarm on ${key} ${[...hits.get(key)]}`)
  }
})
