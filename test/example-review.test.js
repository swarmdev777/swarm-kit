import assert from 'node:assert/strict';
import test from 'node:test';
import { original, patches, review, probe } from '../examples/review/cases.mjs';

test('the original picks the last eligible index and preserves the empty state', () => {
  assert.equal(original([], 0), -1);
  assert.equal(original([40], 39), -1);
  assert.equal(original([40], 40), 0);
  assert.equal(original([0, 40, 80, 80, 120], 80), 3);
  assert.equal(original([0, 40, 80], 99), 2);
});

test('each revision exposes its actual remaining failures', () => {
  const failures = id => review(id).filter(r => !r.pass).map(r => [r.name, r.expected, r.actual]);
  const tie = ['Same timestamp', 3, 2];
  assert.deepEqual(failures('pr'), [tie, ['Before first frame', -1, 0], ['Empty replay', -1, 0]]);
  assert.deepEqual(failures('partial'), [tie]);
  assert.deepEqual(failures('fixed'), []);
  assert.throws(() => review('unknown'), RangeError);
});

test('review links resolve to the relevant statement in the displayed function', () => {
  for (const { id, fn } of patches) {
    const lines = String(fn).split('\n');
    const rows = review(id);
    assert.equal(rows.length, 8);
    for (const row of rows) {
      assert.ok(lines[row.line - 1]?.trim());
      if (!row.pass) {
        assert.match(lines[row.line - 1], row.expected === -1 ? /Math.max/ : /return mid/);
      }
    }
  }
});

test('fixed search matches a linear scan across repeated timestamps and gaps', () => {
  const fixed = patches.find(p => p.id === 'fixed').fn;
  function check(times) {
    for (let ms = -1; ms <= 7; ms++) {
      assert.equal(fixed(times, ms), original(times, ms), `[${times}] at ${ms} ms`);
    }
    if (times.length < 7) {
      for (let time = times.at(-1) ?? 0; time <= 6; time += 2) check([...times, time]);
    }
  }
  check([]);
});

test('custom frame probes expose a new tie and bound the work',()=>{
  const custom='0, 7, 49, 49, 98'
  const partial=probe(patches[1].fn,custom)
  assert.deepEqual(partial.points.filter(p=>p.actual!==p.expected),[{ms:49,expected:3,actual:2}])
  assert.equal(probe(patches[2].fn,custom).points.filter(p=>p.actual!==p.expected).length,0)
  for(const bad of ['', '0,201', '9,8', 'hi', '3.1,4', '0,'.repeat(24)+'0']) {
    assert.throws(()=>probe(patches[0].fn,bad),RangeError)
  }
})
