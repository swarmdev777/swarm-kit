import test from 'node:test'
import assert from 'node:assert/strict'
import {createCrawler} from '../src/crawl.js'
import {makeSite, audit, home} from '../examples/audit/model.mjs'

test('the audit finds exactly the planted faults on 60 sites',async()=>{
  for (let seed = 1; seed <= 60; seed++) {
    const {pages,planted} = makeSite(seed), load = async url => { if (!pages.has(url)) throw new Error('404'); return pages.get(url) }
    const out = audit(await createCrawler({load,maxDepth:12}).run(home),[...pages.keys()])
    assert.deepEqual(out.broken.map(b => b.url).sort(),planted.broken.sort(),'seed '+seed); assert.deepEqual(out.untitled,planted.untitled); assert.deepEqual(out.alone,planted.alone)
    assert.ok(planted.deep.every(u => out.deep.includes(u)),'seed '+seed+' '+out.deep); assert.ok(out.deep.every(u => u.includes('/archive/')))
    for (const b of out.broken) assert.ok(b.from.every(u => pages.get(u).links.includes(b.url)) && b.from.length)
  }
})
