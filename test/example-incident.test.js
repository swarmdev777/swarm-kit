import test from 'node:test'
import assert from 'node:assert/strict'
import {makeIncident, findOnsets, findRoot, findDeploys, findErrors, conclude} from '../examples/incident/model.mjs'

test('the checks find the planted cause in 300 incidents, without reading the answer',()=>{
  for (let seed = 1; seed <= 300; seed++) {
    const {answer,...data} = makeIncident(seed), onsets = findOnsets(data), root = findRoot(onsets)
    const out = conclude({root,deploys:findDeploys(data,onsets),errors:findErrors(data,onsets)})
    assert.deepEqual([out.root,out.deploy?.version,out.error?.text],[answer.root,answer.version,answer.error],'seed '+seed)
  }
})
test('a calm half hour raises nothing',()=>{
  const {metrics} = makeIncident(1), calm = Object.fromEntries(Object.entries(metrics).map(([k,v]) => [k,v.map((_,i) => v[i%10])]))
  assert.deepEqual(findOnsets({metrics:calm}),{})
})
