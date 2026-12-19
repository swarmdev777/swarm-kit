import test from 'node:test'
import assert from 'node:assert/strict'
import {analyze, check, fixture, serialize} from '../examples/rescue/model.mjs'

test('ship rename blocks both scenes but sky rename leaves hangar working', () => {
  const ship = analyze('ship','link',false)
  const sky = analyze('sky','link',false)
  assert.equal(ship.results.ship.state,'fail')
  assert.equal(ship.results.sky.state,'pass')
  assert.equal(ship.results.hangar.state,'blocked')
  assert.equal(ship.results.flight.state,'blocked')
  assert.equal(ship.results.release.state,'blocked')
  assert.equal(ship.blocked,3)
  assert.equal(sky.results.hangar.state,'pass')
  assert.equal(sky.results.flight.state,'blocked')
  assert.equal(sky.blocked,2)
  assert.equal(sky.failed,1)
})

test('an existing sprite with the wrong role also breaks the release', () => {
  const file = fixture('ship', 'link')
  file.bindings.ship = 'halo'
  assert.equal(check(file).ship.detail, 'Ship → "halo" (wrong role)')
  assert.equal(check(file).release.state,'blocked')
})

for (const fault of ['ship','sky']) for (const fix of ['link','key']) {
  test(fault+' / '+fix+' patch reproduces the verified JSON from the download', () => {
    const preview = analyze(fault, fix, false)
    const result = analyze(fault, fix, true)
    assert.equal(preview.patch,result.patch)
    assert.deepEqual(preview.file,result.original)
    const original = serialize(result.original).split('\n')
    const [from,to,header,...lines] = result.patch.trimEnd().split('\n')
    assert.equal(from,'--- a/starling.json')
    assert.equal(to,'+++ b/starling.json')
    const [,start,count] = /^@@ -(\d+),(\d+) \+\1,\2 @@$/.exec(header)
    const side = skip => lines.filter(s => !s.startsWith(skip)).map(s => s.slice(1))
    assert.deepEqual(side('+'),original.slice(+start-1,+start-1+Number(count)))
    original.splice(+start-1,+count,...side('-'))
    assert.equal(original.join('\n'),serialize(result.file))
    assert.equal(result.passed,5)
    assert.equal(result.rejected,true)
    assert.equal(result.blocked,0)
    assert.equal(check(JSON.parse(original.join('\n'))).release.state,'pass')
    assert.equal(result.file.bindings[fault],fix === 'key' ? result.original.bindings[fault]
      : Object.keys(result.original.sprites).find(k => result.original.sprites[k].role === fault))
  })
}
