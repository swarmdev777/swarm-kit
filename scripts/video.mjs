// Records the demo video from the running examples: docs/media/demo.mp4, a poster
// and a short GIF. Usage: npm run video   (needs ffmpeg)
import {execFileSync, spawn} from 'node:child_process'
import {mkdtemp, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {launch, root, serve, sleep} from '../test/browser/chrome.mjs'

const W = 1280, H = 720, FADE = .35
const base = `*{box-sizing:border-box}body{margin:0;height:100vh;background:#f3efe6;color:#17150f;font:16px/1.5 system-ui,sans-serif;overflow:hidden}`
const card = (title, line, extra='') => `<style>${base}body{display:grid;place-content:center;text-align:center}h1{font-size:112px;letter-spacing:-.055em;line-height:1;margin:0 0 20px}p{font-size:29px;margin:0;color:#6b6453}
  @keyframes in{from{opacity:0;transform:translateY(16px)}}h1,p{animation:in .6s both}p{animation-delay:.25s}</style><h1>${title}</h1><p>${line}</p>${extra}`
const code = [`import {createCrew} from 'swarm-kit'`,``,`const crew = createCrew('#desk', [`,`  {id:'errors', actor:'Bruno', at:'logs', run:readLogs},`,`  {id:'release', actor:'Odile', at:'releases', run:findRelease},`,`  {id:'report', needs:['errors', 'release'], run:conclude}`,`])`,``,`await crew.run(telemetry)`]
const editor = `<style>${base}body{display:grid;place-content:center}pre{font:25px/1.65 ui-monospace,monospace;margin:0;background:#17150f;color:#f3efe6;padding:44px 54px;border-radius:14px;width:1080px;height:470px}pre span{white-space:pre}</style><pre></pre>
  <script>const t=${JSON.stringify(code.join('\n'))},p=document.querySelector('pre');let n=0;const s=performance.now();(function f(){n=Math.min(t.length,Math.floor((performance.now()-s)/9));p.textContent=t.slice(0,n)+(n<t.length?'▌':'');if(n<t.length)requestAnimationFrame(f)})()</script>`
// The terminal shows the output of a real run, line by line at the times it came.
async function terminal() {
  const lines = [], began = performance.now(), child = spawn(process.execPath,['bin/swarm-kit.mjs','run','examples/cli/release.mjs'],{cwd:root})
  child.stdout.on('data',d => lines.push([performance.now()-began,String(d)]))
  await new Promise(done => child.on('close',done))
  return `<style>${base}body{background:#17150f;padding:34px 48px}pre{font:18.5px/1.42 ui-monospace,monospace;margin:0;color:#e9e2d2}b{color:#ff9a78}</style><pre><b>$ npx swarm-kit run release.mjs</b>\n</pre>
    <script>const l=${JSON.stringify(lines).replaceAll('<','\\u003c')},p=document.querySelector('pre');for(const [t,s] of l)setTimeout(()=>p.append(s),400+t*1.6)</script>`
}
const click = s => `document.querySelector(${JSON.stringify(s)}).click()`
// [name, address or HTML, seconds, caption, seconds to skip before recording, script to run first]
const scenes = [
  ['title',card('swarm-kit','Run small tasks together. Show each one at work.'),2.6],
  ['code',editor,4.2],
  ['incident','examples/incident/',8.2,'Incident: find the release that broke it',.2],
  ['inbox','examples/inbox/',7.5,'Inbox: three readers share one queue',.2],
  ['ledger','examples/ledger/',6.4,'Ledger: match payments to invoices',.2],
  ['audit','examples/audit/',4.6,'Site audit: a crawl with a report',.1],
  ['signals','examples/signals/',6.5,'Signals: rules over a live stream',4.2,click('#speed')],
  ['review','examples/review/?tour=1',8,'Review: break it, then fix it',.2],
  ['timeline','examples/timeline/',6.8,'Timeline: what held the run up',.1],
  ['terminal',terminal,4.6,'The same scheduler in a terminal'],
  ['end',card('swarm-kit','No dependencies. No build step. MIT.'),2.8]
]
const out = join(root,'docs/media'), work = await mkdtemp(join(tmpdir(),'swarm-video-')), server = await serve(), chrome = await launch()
const ffmpeg = (...args) => execFileSync('ffmpeg',['-v','error','-y',...args],{stdio:['ignore','inherit','inherit']})
const clips = []
try {
  for (const [name,source,seconds,caption,skip=0,first] of scenes) {
    const page = await chrome.open(), frames = []
    // The light pages are taller. Film them from a little further away.
    const light = caption && !['signals','review','terminal'].includes(name), far = light ? 1.2 : name === 'review' ? 1.1 : 1
    await page.size(Math.round(W*far),Math.round(H*far))
    page.on('Page.screencastFrame',({data,metadata,sessionId}) => { frames.push([metadata.timestamp,data]); page.send('Page.screencastFrameAck',{sessionId}).catch(() => {}) })
    const html = typeof source === 'function' ? await source() : source
    if (html.startsWith('<')) await page.send('Page.setDocumentContent',{frameId:(await page.send('Page.getFrameTree')).frameTree.frame.id,html:'<!doctype html><meta charset="utf-8">'+html})
    else await page.go(server.url+html)
    if (caption) await page.evaluate(`(() => { const d = document.createElement('div'); d.textContent = ${JSON.stringify(caption)}; d.style.cssText = 'position:fixed;'+(${light || name === 'terminal'} ? 'right:34px;top:30px;' : 'left:28px;bottom:26px;')+'z-index:99;background:#17150f;color:#fff;border:2px solid #f3efe6;font:650 21px system-ui;padding:11px 18px;border-radius:9px'; document.body.append(d); const s = document.createElement('style'); s.textContent = '::-webkit-scrollbar{display:none}'; document.head.append(s) })()`)
    if (first) await page.evaluate(first)
    await sleep(skip*1000)
    await page.send('Page.startScreencast',{format:'jpeg',quality:94,everyNthFrame:1})
    const from = Date.now()/1000
    await sleep(seconds*1000); await page.send('Page.stopScreencast')
    const until = Date.now()/1000, list = []
    for (const [i,[time,data]] of frames.entries()) {
      const file = join(work,`${name}-${i}.jpg`)
      await writeFile(file,Buffer.from(data,'base64'))
      const start = i ? time : Math.min(time,from), end = i+1 < frames.length ? frames[i+1][0] : until
      list.push(`file '${file}'\nduration ${Math.max(.001,end-start).toFixed(4)}`)
    }
    list.push(list.at(-1).split('\n')[0])
    const clip = join(work,name+'.mp4')
    await writeFile(join(work,name+'.txt'),list.join('\n'))
    ffmpeg('-f','concat','-safe','0','-i',join(work,name+'.txt'),'-vf',`fps=30,scale=${W}:${H},format=yuv420p,tpad=stop_mode=clone:stop_duration=1`,'-t',String(seconds),'-c:v','libx264','-crf','14','-preset','veryfast',clip)
    clips.push([clip,seconds]); console.log(name,frames.length,'frames',page.errors.join(' | '))
    await page.close()
  }
  let at = 0, chain = '[0]null[v0];'
  clips.forEach(([,s],i) => { if (i) { chain += `[v${i-1}][${i}]xfade=transition=fade:duration=${FADE}:offset=${(at-FADE*i).toFixed(3)}[v${i}];` } at += s })
  const video = join(out,'demo.mp4'), last = clips.length-1
  ffmpeg(...clips.flatMap(([c]) => ['-i',c]),'-filter_complex',chain.slice(0,-1),'-map',`[v${last}]`,'-c:v','libx264','-crf','23','-preset','slow','-pix_fmt','yuv420p','-movflags','+faststart',video)
  // The GIF for the README: a few seconds out of four scenes.
  const starts = {}; at = 0; scenes.forEach(([name,,s],i) => { starts[name] = at-FADE*i; at += s })
  const cuts = [['incident',.6,6.8],['inbox',1.4,3.6],['ledger',.8,3.4],['terminal',.5,3.4]]
  const parts = cuts.map(([name,from,length],i) => `[0]trim=${(starts[name]+from).toFixed(2)}:${(starts[name]+from+length).toFixed(2)},setpts=PTS-STARTPTS[c${i}];`).join('')
  ffmpeg('-i',video,'-filter_complex',parts+cuts.map((_,i) => `[c${i}]`).join('')+`concat=n=${cuts.length},fps=12,scale=820:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`,join(out,'demo.gif'))
  ffmpeg('-ss',String(starts.incident+4.6),'-i',video,'-frames:v','1',join(out,'demo.png'))
} finally { await chrome.close(); server.close(); await rm(work,{recursive:true,force:true}) }
