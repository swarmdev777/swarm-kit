// The replay stores frames in capture order, with nondecreasing times in ms.
export const original = function frameAt(times, seekMs) {
  for (let i = times.length - 1; i >= 0; i--) {
    if (times[i] <= seekMs) return i;
  }
  return -1;
};

const proposed = function frameAt(times, seekMs) {
  let lo = 0;
  let hi = times.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (times[mid] === seekMs) return mid;
    if (times[mid] < seekMs) lo = mid + 1;
    else hi = mid;
  }
  return Math.max(0, lo - 1);
};

const partial = function frameAt(times, seekMs) {
  let lo = 0;
  let hi = times.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (times[mid] === seekMs) return mid;
    if (times[mid] < seekMs) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
};

const fixed = function frameAt(times, seekMs) {
  let lo = 0;
  let hi = times.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (times[mid] <= seekMs) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
};

export const patches = [
  { id: 'pr', label: 'Proposed', fn: proposed },
  { id: 'partial', label: 'Fix bounds', fn: partial },
  { id: 'fixed', label: 'Fix ties too', fn: fixed },
];

export const reviewComment =
  'Two frames land at 80 ms. Returning the first match shows frame 2 and drops the score update in frame 3. Can we advance lo on equality and return lo - 1 after the loop?';

const cases = [
  ['Between frames', [0, 40, 80, 120], 65,
    'At 65 ms the viewer should still show the 40 ms frame.'],
  ['Exact match', [0, 40, 80], 40,
    'The playhead lands exactly on the second frame.'],
  ['Same timestamp', [0, 40, 80, 80, 120], 80,
    'Frame 3 records the score update in the same millisecond as frame 2. The later capture wins.'],
  ['Before first frame', [40, 80, 120], 10,
    'The first capture is still 30 ms away. Return -1 so the replay stays blank.'],
  ['Empty replay', [], 0,
    'No frames have loaded yet. Index 0 would point to a missing frame.'],
  ['Single frame', [40], 40,
    'A replay with one capture becomes visible at its timestamp.'],
  ['Final frame', [0, 40, 80, 120], 120,
    'Seeking to the end should show the last recorded frame.'],
  ['Past the end', [0, 40, 80, 120], 500,
    'Hold the final frame while the playback clock runs past the last capture.'],
];

export function review(id) {
  const patch = patches.find(p => p.id === id);
  if (!patch) throw new RangeError('Unknown replay patch');
  const lines = String(patch.fn).split('\n');
  const exact = lines.findIndex(line => line.includes('return mid')) + 1;
  const advance = lines.findIndex(line => line.includes('lo = mid + 1')) + 1;
  const result = lines.findIndex(line => line.trimStart().startsWith('return ')) + 1;
  return cases.map(([name, times, seekMs, detail]) => {
    const expected = original(times, seekMs);
    const actual = patch.fn(times, seekMs);
    const input = `frameAt([${times.join(', ')}], ${seekMs})`;
    const line = times.includes(seekMs) ? exact || advance : result;
    return { name, expected, actual, pass: actual === expected, input, detail, line };
  });
}

// Accept data only. A short time window makes an exhaustive sweep cheap.
export function probe(fn, input) {
  const text = input.trim();
  if (!/^\d{1,3}(?:\s*,\s*\d{1,3}){0,23}$/.test(text)) {
    throw new RangeError('Enter 1–24 comma-separated frame times in ms.');
  }
  const times = text.split(',').map(Number);
  if (times.some((t, i) => t > 200 || t < times[i - 1])) {
    throw new RangeError('Use ascending times from 0 to 200 ms. Ties are allowed.');
  }
  const points = Array.from({length:225}, (_, i) => {
    const ms = i - 12;
    return {ms, expected:original(times, ms), actual:fn(times, ms)};
  });
  return {times, points};
}
