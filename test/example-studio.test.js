import test from 'node:test'
import assert from 'node:assert/strict'
import {initial, normalize, render, vibes} from '../examples/studio/model.mjs'

const now = new Date('2026-12-19T03:22:07Z')
const base = initial(now)
const reminder = file => decodeURIComponent(file.match(/data:text\/calendar;charset=utf-8,([^"]+)/)[1])

test('site contains the preview and a single all-day launch event', () => {
  const {html,file} = render(base, now)
  assert.ok(file.includes(html))
  assert.match(file, /download="launch.ics"/)
  assert.doesNotMatch(file, /<script|<link|https?:\/\//i)
  const ics = reminder(file)
  assert.match(ics, /DTSTAMP:20261219T032207Z/)
  assert.match(ics, /DTSTART;VALUE=DATE:20270118/)
  assert.match(ics, /SUMMARY:Sundrift launch/)
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'))
})

test('untrusted values cannot add elements, styles or calendar fields', () => {
  const {file} = render({
    name:'</title><script>alert(1)', headline:'<img src=x onerror=alert()>',
    pitch:'" /><style> & ;,\\\r\nBEGIN:VEVENT', date:'2028-02-29', vibe:'__proto__'
  }, now)
  assert.doesNotMatch(file, /<script|<img/i)
  assert.match(file, /&lt;\/title&gt;&lt;script&gt;/)
  assert.match(file, /&quot; \/&gt;&lt;style&gt; &amp;/)
  assert.match(file, /ls-page dawn/)
  const ics = reminder(file)
  assert.equal(ics.split('\r\n').filter(line=>line==='BEGIN:VEVENT').length,1)
  assert.ok(ics.includes('\\;\\,\\\\ BEGIN:VEVENT'))
})

test('unicode calendar lines fold by byte length', () => {
  const pitch = '🌲Гори '.repeat(20).trim()
  const ics = reminder(render({...base,pitch},now).file)
  assert.ok(ics.split('\r\n').every(line=>Buffer.byteLength(line)<=75))
  assert.ok(ics.replaceAll('\r\n ', '').includes(pitch))
  assert.ok(reminder(render({...base,pitch:'🌲\ud800'}, now).file).includes('🌲\ufffd'))
})

test('art is deterministic, changes with brand and vibe, survives copy edits', () => {
  const art = input => render(input,now).html.split('data-target="studio-art">')[1]
  assert.equal(art(base),art({...base,pitch:'Test'}))
  assert.notEqual(art(base),art({...base,name:'Test'}))
  assert.equal(new Set(vibes.map(vibe=>art({...base,vibe}))).size,3)
})

test('empty, overlong and invalid calendar inputs are rejected', () => {
  for (const invalid of [{date:'2025-02-29'}, {date:'2026-10-01\r\nTEST'}, {name:'   '}, {pitch:'a'.repeat(157)}]) {
    assert.throws(()=>normalize({...base,...invalid}), RangeError)
  }
})
