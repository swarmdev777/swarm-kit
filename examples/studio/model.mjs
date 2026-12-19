// The preview and the download use one renderer. No scripts or remote assets in the page.
export const vibes = ['dawn', 'night', 'ink']
export const limits = {name: 32, headline: 60, pitch: 156}

export function initial(now = new Date()) {
  const launch = new Date(now)
  launch.setUTCDate(launch.getUTCDate() + 30)
  return {
    name: 'Sundrift', headline: 'Take the long way.',
    pitch: 'Offline trail maps for weekend hikers. Discover quiet paths, hidden lakes and the best spots to watch the sunset.',
    date: launch.toISOString().slice(0, 10), vibe: 'dawn'
  }
}

const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')

export function normalize(input) {
  const out = {}
  for (const [key, limit] of Object.entries(limits)) {
    const value = String(input[key] ?? '').replace(/[\ud800-\udfff]/gu, '\ufffd')
      .replace(/[\s\x00-\x1f\x7f]+/g, ' ').trim()
    if (!value || value.length > limit) throw new RangeError('Check the ' + key)
    out[key] = value
  }
  const date = String(input.date)
  const d = new Date(date + 'T00:00:00Z')
  if (!/^[1-9]\d{3}-\d\d-\d\d$/.test(date) || !Number.isFinite(+d) ||
      !d.toISOString().startsWith(date)) throw new RangeError('Check the launch date')
  return {...out, date, vibe: vibes.includes(input.vibe) ? input.vibe : 'dawn'}
}

// Calendar content lines fold at 75 octets, never inside a Unicode code point.
function fold(line) {
  let n = 0, result = ''
  for (const ch of line) {
    const code = ch.codePointAt(0)
    const size = code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4
    if (n + size > 75) { result += '\r\n '; n = 1 }
    result += ch
    n += size
  }
  return result
}

function seed(s) {
  let value = 2166136261
  for (const c of s) value = Math.imul(value ^ c.codePointAt(0), 16777619)
  return value >>> 0
}

function calendar({name, pitch, date}, now) {
  const protect = s => s.replace(/[\\;,]/g, '\\$&')
  const start = date.replaceAll('-', '')
  const stamp = now.toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z'
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Launch Studio//EN',
    'BEGIN:VEVENT', 'UID:' + seed(name) + '-' + start + '@studio.invalid',
    'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + start,
    'SUMMARY:' + protect(name) + ' launch', 'DESCRIPTION:' + protect(pitch),
    'END:VEVENT', 'END:VCALENDAR', ''
  ].map(fold).join('\r\n')
}

const themes = {
  dawn: ['#ff6437','#ffc176','#fff5bb','#fc8448','#ea4c2b','#af2b2b','#641f31','#271c2c','#ffb965'],
  night: ['#0f1445','#8372e9','#dcfff5','#636ce0','#483dac','#2f277f','#1b1756','#0e0d31','#7af1ec'],
  ink: ['#f5de61','#f5de61','#ff541d','#faf5d9','#527bfa','#1546df','#102ca2','#09175c','#faf5d9']
}

function mark(vibe, n) {
  const count = 7 + n % 5
  const rays = Array.from({length: count}, (_, i) =>
    '<path d="M0 -11v-8" transform="rotate(' + (i * 180 / (count - 1) - 90) + ')"/>').join('')
  return `<svg viewBox="0 0 42 34" aria-hidden="true" width="42" height="34">
    <g stroke="currentColor" stroke-width="3" transform="translate(21 20)">
      ${rays}<path d="M-6 0a6 6 0 0 1 12 0" fill="currentColor"/>
      <path d="M-19 5h38m-32 6h26" stroke-width="${vibe === 'ink' ? 5 : 3}"/>
    </g></svg>`
}

// Produce a small, repeatable screen print from the name. Draw the shorelines
// back to front so their shapes and the winding river share a vanishing point.
function print(name, vibe) {
  let n = seed(name + vibe)
  const random = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296)
  const [top, bottom, sun, far, middle, near, woods, land, water] = themes[vibe]
  const x = 220 + Math.round(random() * 85), y = 178 + Math.round(random() * 48)
  const night = vibe === 'night', ink = vibe === 'ink'
  const repeat = (count, fn) => Array.from({length:count}, (_, i) => fn(i)).join('')
  const stars = repeat(night ? 80 : 14, i => {
    const a = Math.round(random()*500), b = Math.round(random()*180), r = i % 8 ? 1 : 4
    return `<path d="M${a} ${b}h${r*2}m-${r} -${r}v${r*2}"/>`
  })
  const ridge = (color, heights) => {
    const points = heights.map((v,i) => (i*50)+','+(v+Math.round(random()*30))).join(' ')
    return `<polygon fill="${color}" points="0,540 ${points} 500,540"/>`
  }
  const forest = repeat(114, i => {
    const a = i * 5, side = i < 57 ? 1 : -1
    const h = Math.round(8 + random()*23), b = Math.round(side === 1 ? 284 + a*.44 : 547 - a*.5)
    return `<path d="M${a} ${b-h}l-5 ${h+10}h10Z"/>`
  })
  const pine = (a,b,scale) => `<g fill="${land}" transform="translate(${a} ${b}) scale(${scale})">
    <path d="M-3 0L0-200 3 0Z"/>${repeat(13,i=>{
      const w = Math.round((i+3)*(1+random()*1.5))
      return `<path d="M0 ${i*11-200}l${w} 35 -${w} -7 -${w} 10Z"/>`
    })}</g>`
  return `<svg viewBox="0 0 500 540" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="ls-sky" x2="0" y2="1">
        <stop stop-color="${top}"/><stop offset="0.59" stop-color="${bottom}"/>
      </linearGradient>
      <pattern id="ls-grain" width="4" height="4" patternUnits="userSpaceOnUse">
        <circle cx="1" cy="1" r=".8" fill="${land}"/>
      </pattern>
    </defs>
    <rect width="500" height="540" fill="url(#ls-sky)"/>
    <g stroke="${sun}" stroke-width="1.5">${stars}</g>
    <circle cx="${x}" cy="${y}" r="123" fill="${sun}"/>
    <g fill="none" stroke="${sun}" opacity=".65">
      ${repeat(ink ? 13 : 3, i=>`<circle cx="${x}" cy="${y}" r="${131+i*9}"/>`)}
    </g>
    ${night ? `<circle cx="${x+39}" cy="${y-26}" r="112" fill="#413e91"/>` : ''}
    <g stroke="${land}" fill="none" stroke-width="2.8">
      <path d="M100 142q12 -4 20 6q4 -13 18 -15M74 164q10 0 16 7q5 -9 14 -10M144 113q9 0 13 5q4 -9 13 -10"/>
    </g>
    ${ridge(far, [174,185,226,205,240,258,234,192,208,161,152])}
    ${ridge(middle, [213,229,256,246,274,265,282,264,240,213,208])}
    ${ridge(near, [234,245,267,292,292,306,298,274,264,260,208])}
    <path fill="${water}" d="M0 326h500v214H0Z"/>
    <g stroke="${sun}" stroke-width="3" opacity=".75">${repeat(18,i=>
      `<path d="M${Math.round(145 + random()*170)} ${329 + i*5}h${16 + i}"/>`)}</g>
    <g fill="${woods}">${forest}
      <path d="M0 275L255 387Q58 401 96 480H0ZM500 291L292 397Q465 408 305 440L500 472Z"/>
    </g>
    <path fill="${land}" d="M0 356Q101 390 224 474T500 418V540H0Z"/>
    ${pine(458,480,1.12)}${pine(410,495,.75)}${pine(490,468,.64)}${pine(66,420,.72)}${pine(26,400,.45)}
    <rect width="500" height="540" fill="url(#ls-grain)" opacity="${ink ? .24 : .11}"/>
  </svg>`
}

export const pageCSS = `
.ls-print{container-type:inline-size;width:100%;color-scheme:light}
.ls-page{--paper:#fff4dc;--ink:#31172a;--hot:#d3411b;--radius:50px;background:var(--paper);color:var(--ink);font:16px/1.4 Arial,sans-serif;padding:3.4cqw 4.5cqw 4.5cqw;overflow-wrap:anywhere}
.ls-page.night{--paper:#12112a;--ink:#f1edff;--hot:#75eee2}
.ls-page.ink{--paper:#fffce6;--ink:#09175c;--hot:#1546df;--radius:0}
.ls-page header,.ls-logo,.ls-calendar{display:flex;align-items:center;gap:.56em}
.ls-page header{justify-content:space-between;padding-bottom:2.8cqw;border-bottom:1px solid color-mix(in srgb,var(--ink) 30%,transparent)}
.ls-logo{font:bold clamp(19px,3cqw,45px)/1.04 Arial,sans-serif;letter-spacing:-.055em;min-width:0;gap:.35em}
.ls-logo svg{color:var(--hot);flex:none;width:1.32em;height:auto}
.ls-page time{font:600 clamp(10px,1.34cqw,20px)/1.3 ui-monospace,monospace;letter-spacing:.04em;text-align:right;text-transform:uppercase;flex:none}
.ls-page time span{font-weight:400;margin-right:1em;opacity:.8}
.ls-content{display:grid;grid-template-columns:1fr 1fr;gap:4cqw;align-items:center;padding-top:3.5cqw}
.ls-content>div{min-width:0}
.ls-page h1{font:500 var(--title)/.94 Georgia,'Times New Roman',serif;letter-spacing:-.065em;margin:0;text-wrap:balance}
.ls-page.night h1,.ls-page.ink h1{font:bold calc(.88 * var(--title))/.96 Arial,sans-serif;letter-spacing:-.075em}
.ls-page.ink h1{text-transform:uppercase;font-size:calc(.77 * var(--title))}
.ls-page p{font:400 clamp(14px,1.95cqw,26px)/1.42 Arial,sans-serif;letter-spacing:-.015em;margin:2.8cqw 0 3.4cqw;max-width:35ch;text-wrap:pretty}
.ls-art svg{display:block;width:100%;height:auto}
.ls-page.dawn .ls-art{border-radius:50% 50% 1% 1% / 46% 46% 1% 1%;overflow:hidden}
.ls-page.night .ls-art{border-radius:100% 100% 100% 0;overflow:hidden}
.ls-page .ls-calendar{width:fit-content;background:var(--ink);color:var(--paper);padding:.92em 1.48em;border-radius:var(--radius);text-decoration:none;font:bold clamp(13px,1.72cqw,24px)/1.2 Arial,sans-serif}
.ls-calendar svg{width:1.2em;height:1.2em}
.ls-page .ls-calendar:hover{box-shadow:0 0 0 3px var(--paper),0 0 0 5px var(--ink)}
.ls-page .ls-calendar:focus-visible{outline:3px solid var(--hot);outline-offset:4px}
@container (max-width:540px){
  .ls-page{padding:5cqw 6cqw 7cqw}
  .ls-page time span{display:block;margin:0}
  .ls-page header{padding-bottom:4cqw}
  .ls-content{grid-template-columns:minmax(0,1fr);padding-top:7cqw;gap:7cqw}
  .ls-page h1{--title:var(--mobile)!important}
  .ls-page p{margin:4.5cqw 0 5.5cqw;max-width:none;font-size:clamp(15px,4.5cqw,20px)}
  .ls-page .ls-art{border-radius:0}
  .ls-art svg{height:60cqw;object-fit:cover}
}
`

export function render(input, now = new Date()) {
  const brief = normalize(input)
  const {name, headline, pitch, vibe, date} = brief
  const when = new Date(date).toLocaleDateString('en-US', {
    timeZone:'UTC', year:'numeric', month:'short', day:'numeric'
  })
  const reminder = encodeURIComponent(calendar(brief, now))
  const title = headline.length > 37 ? 5.3 : headline.length > 22 ? 6.9 : 9.4
  const html = `<div class="ls-print">
  <article class="ls-page ${vibe}">
    <header>
      <div class="ls-logo" data-target="studio-logo">${mark(vibe, seed(name))}<span>${escape(name)}</span></div>
      <time data-target="studio-launch" datetime="${date}"><span>Launching</span>${when}</time>
    </header>
    <div class="ls-content">
      <div>
        <h1 data-target="studio-title" style="--title:${title}cqw;--mobile:${(title*1.6).toFixed(1)}cqw">${escape(headline)}</h1>
        <p data-target="studio-copy">${escape(pitch)}</p>
        <a class="ls-calendar" data-target="studio-cta" href="data:text/calendar;charset=utf-8,${reminder}" download="launch.ics">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="2" y="4" width="16" height="14" rx="2"/><path d="M2 9h16M6 1v6m8-6v6M6 13h4"/></svg>Save the date
        </a>
      </div>
      <div class="ls-art" data-target="studio-art">${print(name,vibe)}</div>
    </div>
  </article>
</div>`
  const file = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(name)} — ${escape(headline)}</title>
<meta name="description" content="${escape(pitch)}">
<style>
body{margin:0;display:grid;place-items:center;min-height:100vh;background:${{dawn:'#fff4dc',night:'#12112a',ink:'#fffce6'}[vibe]}}
main{width:min(100%,1450px)}
${pageCSS}
</style>
</head>
<body>
<main>${html}</main>
</body>
</html>`
  return {html, file}
}
