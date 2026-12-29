// Opens every example in a real browser. Usage: npm run test:browser [name ...]
import assert from 'node:assert/strict'
import {launch, serve, sleep} from './chrome.mjs'

const text = selector => `(document.querySelector(${JSON.stringify(selector)})?.textContent ?? '')`
const click = selector => `document.querySelector(${JSON.stringify(selector)}).click()`
const set = (selector,value) => `(() => { const e = document.querySelector(${JSON.stringify(selector)}); e.value = ${JSON.stringify(value)}; e.dispatchEvent(new Event('input',{bubbles:true})) })()`
const narrow = async page => {
  await page.size(390,800,true); await sleep(250)
  assert.ok(await page.evaluate('document.documentElement.scrollWidth <= innerWidth'),'wider than a phone')
}
// True when some canvas pixel over the page is drawn, which is how a cursor shows.
const ink = `[...document.querySelectorAll('canvas[aria-hidden=true]')].some(c => c.width && c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v => v))`

const cases = {
  async readme(page, url) {
    const source = await (await fetch(url+'README.md')).text()
    const example = source.split('```html\n')[1]?.split('```')[0]
    assert.ok(example, 'Missing README example')
    await page.go(url)
    await page.evaluate(`document.open(); document.write(${JSON.stringify(example)}); document.close()`)
    await page.until(`${text('output')} === 'Average: 14.4'`)
    await narrow(page)
  },
  async gallery(page, url) {
    await page.go(url)
    const links = await page.evaluate(`[...document.querySelectorAll('a[href^="examples/"]')].map(a => a.href)`)
    assert.ok(new Set(links).size >= 11)
    for (const link of new Set(links)) assert.equal((await fetch(link)).status,200,link)
    assert.equal(await page.evaluate(`Promise.all([...document.images].map(i => i.decode())).then(() => 'ok')`),'ok')
    await narrow(page)
  },
  async starter(page, url) {
    await page.go(url+'examples/starter/')
    await page.until(ink)
    assert.equal(await page.until(text('#answer')),'14.4')
  },
  async check(page, url) {
    await page.go(url+'examples/check/')
    await page.until(text('#time'))
    assert.match(await page.evaluate(text('.verdict b')),/^Not yet: text too faint, image without alt text$/)
    await page.evaluate(`document.querySelector('form').ink.value = '#221144'`)
    await page.evaluate(set('textarea','<h1>Hi</h1>'))
    await page.until(`${text('.verdict b')} === 'Ship it'`)
    // Six quick edits: only the last may answer.
    for (let i = 0; i < 6; i++) { await page.evaluate(set('textarea','<p>'+'x '.repeat(i)+'</p><img>')); await sleep(280) }
    await page.evaluate(set('textarea',''))
    await page.until(`${text('.verdict b')}.startsWith('No verdict')`)
    assert.equal(await page.evaluate(text('[data-target=weight] b')),'Failed')
    await narrow(page)
  },
  async calm(page, url) {
    await page.calm(true); await page.go(url+'examples/check/')
    const began = performance.now()
    await page.until(text('#time'))
    assert.ok(performance.now()-began < 700)
    assert.equal(await page.evaluate(ink),false)
  },
  async graph(page, url) {
    const states = `[...document.querySelectorAll('.box')].map(b => b.dataset.state).join()`
    await page.go(url+'examples/graph/')
    await page.until(`${states} === 'done,done,done,done,done,done'`)
    await page.evaluate(set('#words','owls'))
    await page.until(`${states} === 'reused,reused,done,reused,done,done'`)
    await page.evaluate(set('#styles',''))
    await page.until(`${states} === 'failed,reused,reused,blocked,reused,blocked'`)
    await narrow(page)
  },
  async race(page, url) {
    await page.go(url+'examples/race/')
    await page.until(`document.querySelectorAll('li').length === 3`)
    const times = await page.evaluate(`[...document.querySelectorAll('li')].map(l => parseFloat(l.lastChild.textContent))`)
    assert.deepEqual(times,times.toSorted((a,b) => a-b))
  },
  async verbs(page, url) { await page.go(url+'examples/verbs/'); await page.until(ink) },
  async review(page, url) {
    await page.go(url+'examples/review/')
    await page.until(`${text('[data-target=cr-total]')} === '5 / 8 passing'`)
    await page.evaluate(click('[data-id=partial]'))
    assert.equal(await page.evaluate(text('[data-target=cr-total]')),'7 / 8 passing')
    await page.evaluate(set('.cr-custom input','0, 7, 49, 49, 98'))
    await page.evaluate(click('.cr-custom button'))
    assert.match(await page.evaluate(text('.cr-nums')),/^49 ms.*Base 3.*PR 2/)
    await page.evaluate(click('[data-id=fixed]'))
    assert.equal(await page.evaluate(text('[data-target=cr-total]')),'8 / 8 passing')
    await narrow(page)
  },
  async studio(page, url) {
    await page.go(url+'examples/studio/')
    await page.evaluate(set('.ls-ask','Launch Nightshift — a dark dashboard for game servers'))
    await page.evaluate(click('.ls-apply'))
    await page.until(`document.querySelector('.ls-status').dataset.state === 'done'`)
    assert.match(await page.evaluate(text('.ls-preview')),/Nightshift/)
    await narrow(page)
  },
  async rescue(page, url) {
    await page.go(url+'examples/rescue/')
    await page.until(`${text('.rs-state')}.includes('1 failed')`)
    await page.evaluate(click('[data-op=apply]'))
    await page.until(`${text('.rs-state')} === '✓ Release passed'`)
    await narrow(page)
  },
  async signals(page, url) {
    await page.go(url+'examples/signals/')
    await page.evaluate(click('#speed'))
    await page.until(`document.querySelectorAll('#log li').length >= 3`,30)
    const names = await page.evaluate(`[...document.querySelectorAll('#log li b')].map(b => b.textContent)`)
    assert.ok(names.every(n => ['COMET','DUNE','HALO'].includes(n)),names.join())
    await narrow(page)
  },
  async incident(page, url) {
    await page.go(url+'examples/incident/')
    await page.until(`${text('#report b')}.startsWith('Roll back')`)
    const first = await page.evaluate(text('#report'))
    assert.equal(await page.evaluate(`document.querySelectorAll('.root').length`),1)
    // Two quick changes: only the last incident may be reported.
    await page.evaluate(click('#next')); await sleep(200); await page.evaluate(click('#next'))
    await page.until(`${text('#report b')}.startsWith('Roll back')`)
    assert.equal(await page.evaluate(text('#seed')),'Generated, seed 3'); assert.notEqual(await page.evaluate(text('#report')),first)
    await narrow(page)
  },
  async inbox(page, url) {
    await page.go(url+'examples/inbox/'); await page.until(ink)
    await page.evaluate(click('#pause')); await sleep(2200)
    const left = await page.evaluate(`document.querySelectorAll('[data-target=new] article').length`); await sleep(700)
    assert.ok(left > 0); assert.equal(await page.evaluate(`document.querySelectorAll('[data-target=new] article').length`),left)
    await page.evaluate(click('#pause')); await page.until(`${text('#state')}.startsWith('12 sorted')`)
    assert.equal(await page.evaluate(`document.querySelectorAll('.col:not(:first-child) article i').length`),12)
    await narrow(page)
  },
  async ledger(page, url) {
    await page.go(url+'examples/ledger/'); await page.until(`${text('#sum b')}.startsWith('4 of 6')`)
    // Pay the short invoice in full by hand.
    await page.evaluate(`(() => { const row = document.querySelector('#invoices [data-kind=short]'), paid = [...document.querySelectorAll('#payments [data-kind=short] input')][0].value, i = row.querySelector('input'); i.value = paid; i.dispatchEvent(new Event('input',{bubbles:true})) })()`)
    await page.until(`${text('#sum b')}.startsWith('5 of 6')`)
    await narrow(page)
  },
  async timeline(page, url) {
    await page.go(url+'examples/timeline/'); await page.until(`document.body.dataset.done === '1'`)
    assert.equal(await page.evaluate(text('#peak')),'3')
    await page.evaluate(set('#limit','1')); await page.until(`document.body.dataset.done === '2'`)
    assert.equal(await page.evaluate(text('#speed')),'1.0×'); assert.ok(await page.evaluate(`document.querySelectorAll('[data-path]').length >= 4`))
    await narrow(page)
  },
  async audit(page, url) {
    await page.go(url+'examples/audit/')
    for (const seed of [1,2]) {
      await page.until(`document.body.dataset.done === '${seed}'`)
      const names = await page.evaluate(`[...document.querySelectorAll('li b')].map(b => b.textContent)`)
      for (const name of ['Broken link','No title','Hard to reach','No link leads here']) assert.ok(names.includes(name),name)
      await page.evaluate(click('#again'))
    }
    await narrow(page)
  },
  // Things the unit tests cannot see: the overlay itself.
  async pointer(page, url) {
    await page.go(url+'examples/starter/')
    await page.until(text('#answer'))
    const result=await page.evaluate(`(async()=>{
      const {createCursors} = await import('/src/index.js')
      const layer=document.createElement('div'), root=document.querySelector('#desk')
      layer.style.cssText='position:absolute;inset:0'
      root.append(layer)
      const cursors=createCursors(layer)
      const signal=new AbortController(), move={actor:'reader',from:'list',to:'answer',verb:'carry',ms:2000}
      const a=cursors.play(move,signal.signal)
      const b=cursors.play({...move,actor:'marker',verb:'mark'})
      const canvas=layer.querySelector('canvas')
      await new Promise(requestAnimationFrame)
      const ink=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some(Boolean)
      signal.abort()
      await a
      cursors.clear()
      await b
      const empty=!canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some(Boolean)
      cursors.destroy()
      return [ink,empty,layer.children.length,layer.style.pointerEvents]
    })()`)
    assert.deepEqual(result,[true,true,0,''])
  },
  async overlay(page, url) {
    await page.go(url+'examples/starter/'); await page.until(text('#answer'))
    const log = await page.evaluate(`(async () => {
      const {createCrew} = await import('/src/index.js'), box = document.querySelector('.box'), count = () => document.querySelectorAll('canvas').length
      const out = [count(),box.style.position]
      const crew = createCrew(box,[{id:'a',at:'list',run:() => new Promise(r => setTimeout(r,900))}])
      const run = crew.run(); out.push(count(),box.style.position)
      crew.destroy(); out.push(count(),box.style.position,(await run).status)
      try { createCrew(box,[{id:'a',needs:['q'],run(){}}]) } catch (error) { out.push(error.message,count()) }
      return out })()`)
    assert.deepEqual(log,[1,'',2,'relative',1,'','cancelled','Unknown dependency q',1])
    const page2 = await page.evaluate(`import('/src/index.js').then(m => m.parsePage('<title>T</title><nav><a href="/n">n</a></nav><h1>Hi  there</h1><p>One <a href="b?utm_source=x#y">two</a></p><ul><li><p>in</p></li></ul><script>window.bad=1</script><a href="mailto:x@y.z">m</a>','https://a.test/x/'))`)
    assert.deepEqual(page2.links,['https://a.test/n','https://a.test/x/b']); assert.equal(page2.title,'Hi there')
    assert.deepEqual(page2.blocks,[['h','Hi there'],['p','One two'],['li','in']]); assert.equal(await page.evaluate('window.bad'),undefined)
  }
}

const wanted = process.argv.slice(2), names = Object.keys(cases).filter(n => !wanted.length || wanted.includes(n))
const server = await serve(), chrome = await launch()
let failed = 0
try {
  // Each case has its own tab, one at a time, because hidden tabs do not draw.
  for (const name of names) {
    const page = await chrome.open(), began = performance.now()
    try {
      await page.size(1280,800)
      await cases[name](page,server.url)
      assert.deepEqual(page.errors,[])
      console.log('ok   ',name,((performance.now()-began)/1000).toFixed(1)+' s')
    } catch (error) {
      failed++; console.log('FAIL ',name,'\n      '+error.message.split('\n').slice(0,12).join('\n      '),page.errors.length ? '\n      page errors: '+page.errors.join(' | ') : '')
    }
    await page.close()
  }
} finally { await chrome.close(); server.close() }
console.log(failed ? failed+' failed' : names.length+' browser checks passed')
process.exitCode = failed ? 1 : 0
