// Records the pictures and GIFs of the README from the running examples.
// Usage: node --experimental-websocket scripts/media.mjs [name ...]   (needs ffmpeg)
import {execFileSync} from 'node:child_process'
import {mkdtemp, mkdir, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {launch, root, serve, sleep} from '../test/browser/chrome.mjs'

const click = selector => `document.querySelector(${JSON.stringify(selector)}).click()`
const set = (selector,value) => `(() => { const e = document.querySelector(${JSON.stringify(selector)}); e.value = ${JSON.stringify(value)}; e.dispatchEvent(new Event('input',{bubbles:true})) })()`
// [path, width, height, seconds of recording (0 for a still only), actions by second, second of the still]
const scenes = {
  incident:['examples/incident/',1200,760,8,{},4.2],
  inbox:['examples/inbox/',1200,760,9,{},5.5],
  ledger:['examples/ledger/',1000,760,7,{},3.6],
  timeline:['examples/timeline/',1000,680,6,{},5.6],
  audit:['examples/audit/',1200,720,5,{},4.6],
  signals:['examples/signals/',1240,700,0,{'-5':p => p.evaluate(click('#speed'))},4],
  review:['examples/review/?tour=1',1240,800,11,{},4],
  graph:['examples/graph/',980,740,0,{4:p => p.evaluate(set('#words','Hello, owls')),6.8:p => p.evaluate(set('#styles',''))},8.6],
  check:['examples/check/',1200,800,0,{},4.5],
  studio:['examples/studio/',1240,760,0,{},6],
  rescue:['examples/rescue/',1240,760,0,{},2],
  phone:['examples/inbox/',390,800,0,{},4]
}
const wanted = process.argv.slice(2), out = join(root,'docs/media')
await mkdir(out,{recursive:true})
const server = await serve(), chrome = await launch(), work = await mkdtemp(join(tmpdir(),'swarm-media-'))
try {
  for (const [name,[path,width,height,seconds,actions,still]] of Object.entries(scenes)) {
    if (wanted.length && !wanted.includes(name)) continue
    const page = await chrome.open(), frames = []
    await page.size(width,height,name === 'phone')
    page.on('Page.screencastFrame',({data,metadata,sessionId}) => { frames.push([metadata.timestamp,data]); page.send('Page.screencastFrameAck',{sessionId}).catch(() => {}) })
    await page.go(server.url+path)
    const steps = Object.entries(actions).map(([at,act]) => [+at,act]).sort((a,b) => a[0]-b[0])
    // Actions with a negative time happen before the recording.
    while (steps.length && steps[0][0] < 0) { const [at,act] = steps.shift(); await act(page); await sleep(-at*1000) }
    if (seconds) await page.send('Page.startScreencast',{format:'jpeg',quality:92,everyNthFrame:name === 'audit' ? 1 : 3})
    const began = performance.now(), marks = [...steps,[still,async p => writeFile(join(out,name+'.png'),await p.shot())]].sort((a,b) => a[0]-b[0])
    for (const [at,act] of marks) { await sleep(Math.max(0,at*1000-(performance.now()-began))); await act(page) }
    await sleep(Math.max(0,seconds*1000-(performance.now()-began)))
    if (seconds) {
      await page.send('Page.stopScreencast')
      const list = []
      for (const [i,[time,data]] of frames.entries()) {
        const file = join(work,`${name}-${i}.jpg`)
        await writeFile(file,Buffer.from(data,'base64'))
        list.push(`file '${file}'\nduration ${(i+1 < frames.length ? frames[i+1][0]-time : .8).toFixed(4)}`)
      }
      await writeFile(join(work,name+'.txt'),list.join('\n'))
      execFileSync('ffmpeg',['-v','error','-y','-threads','2','-filter_threads','2','-f','concat','-safe','0','-i',join(work,name+'.txt'),'-vf',
        'fps=12,scale=860:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',join(out,name+'.gif')])
    }
    console.log(name,frames.length,'frames',page.errors.join(' | '))
    await page.close()
  }
} finally { await chrome.close(); server.close(); await rm(work,{recursive:true,force:true}) }
