import test from 'node:test'
import assert from 'node:assert/strict'
import {createCrawler, canonical, parseRobots} from '../src/crawl.js'

const wait = ms => new Promise(r => setTimeout(r,ms))
const url = n => 'https://a.test/'+n
// A graph as {page:[links]} with optional answer times.
const site = (graph, slow={}) => async address => {
  const name = address.split('/').at(-1)
  if (slow[name]) await wait(slow[name])
  if (!graph[name]) throw new Error('404')
  return {title:name,links:graph[name].map(url)}
}
const names = map => [...map.keys()].map(u => u.split('/').at(-1))
function random(seed) { return () => (seed = Math.imul(seed^seed>>>15,1|seed)+0x6D2B79F5|0, (seed>>>0)/2**32) }

test('one page has one address',()=>{
  assert.equal(canonical('HTTPS://A.test:443/x#part'),'https://a.test/x')
  assert.equal(canonical('../y?utm_source=z&b=2','https://a.test/x/w'),'https://a.test/y?b=2')
  assert.equal(canonical('/?gclid=1','https://a.test'),'https://a.test/')
  assert.equal(canonical('https://a.test./'),'https://a.test/')
})
test('addresses that are not plain web pages are refused',()=>{
  for (const bad of ['mailto:a@b.c','javascript:alert(1)','file:///etc/passwd','https://me:pw@a.test/','not a url','data:text/html,x']) assert.equal(canonical(bad),null,bad)
})
test('breadth-first visits the nearest page before extending another branch',async()=>{
  const graph = {s:['slow','b'],slow:['far'],b:['c'],c:['far'],far:[]}
  const {pages} = await createCrawler({load:site(graph,{slow:40}),maxDepth:9}).run(url('s'))
  assert.equal(pages.get(url('far')).depth,2)
  assert.equal(pages.get(url('far')).parent,url('slow'))
})
test('breadth-first agrees with a plain search on random graphs, whatever the timing',async()=>{
  for (let seed = 1; seed <= 25; seed++) {
    const r = random(seed), n = 4+Math.floor(r()*14), graph = {}
    for (let i = 0; i < n; i++) graph[i] = Array.from({length:Math.floor(r()*4)},()=>String(Math.floor(r()*n)))
    const depth = new Map([['0',0]]), queue = ['0']
    for (const at of queue) for (const next of graph[at]) if (!depth.has(next)) { depth.set(next,depth.get(at)+1); queue.push(next) }
    const maxDepth = seed%4+1, slow = Object.fromEntries(Object.keys(graph).map(k => [k,r()*4]))
    const {pages} = await createCrawler({load:site(graph,slow),maxDepth,delay:0}).run(url('0'))
    assert.deepEqual(new Map([...pages.values()].map(p => [p.title,p.depth]).sort()),new Map([...depth].filter(d => d[1] <= maxDepth).sort()),'seed '+seed)
  }
})
test('a page budget takes the same pages every time',async()=>{
  const graph = {s:['a','b','c'],a:['d'],b:['e'],c:[],d:[],e:[]}
  for (const slow of [{a:20},{b:20},{}]) {
    const out = await createCrawler({load:site(graph,slow),maxPages:5}).run(url('s'))
    assert.deepEqual(names(out.pages).sort(),['a','b','c','d','s'])
    assert.equal(out.status,'limited'); assert.equal(out.waiting,1)
  }
})
test('depth-first follows the newest link before the older ones',async()=>{
  const graph = {s:['a','b'],a:['a1'],a1:['a2'],a2:[],b:[]}
  const {pages} = await createCrawler({load:site(graph),strategy:'depth',maxDepth:9}).run(url('s'))
  assert.deepEqual(names(pages),['s','a','a1','a2','b'])
})
test('depth-first follows cycles once and stops at the page budget',async()=>{
  const graph = {s:['a','b'],a:['c'],b:['d'],c:['s'],d:['e'],e:[]}
  const all = await createCrawler({load:site(graph,{a:8}),strategy:'depth',maxDepth:9}).run(url('s'))
  assert.equal(all.pages.size,6); assert.equal(all.status,'done')
  const some = await createCrawler({load:site(graph),strategy:'depth',maxPages:3,maxDepth:9}).run(url('s'))
  assert.equal(some.pages.size,3); assert.equal(some.status,'limited')
})
test('one reader visits even independent hosts serially',async()=>{
  let active=0,peak=0
  const load=async () => {
    peak=Math.max(peak,++active)
    await wait(3)
    active--
    return {links:[]}
  }
  const starts = ['a','b','c'].flatMap(h => [1,2,3,4,5].map(n => 'https://'+h+'.test/'+n))
  const {pages} = await createCrawler({load}).run(starts)
  assert.equal(peak,1)
  assert.deepEqual([...pages.keys()],starts)
})
test('delay applies between reads, even on different hosts',async()=>{
  const times=[]
  const load = () => { times.push(performance.now()); return {} }
  await createCrawler({load,delay:25}).run([url('a'),'https://b.test/page',url('c')])
  assert.equal(times.length,3)
  assert.ok(times[1]-times[0]>=23 && times[2]-times[1]>=23)
})
test('a link skipped at maximum depth can be reached by a shorter branch',async()=>{
  const load=site({s:['a','b'],a:['c'],c:['x'],b:['x'],x:[]})
  const result=await createCrawler({load,strategy:'depth',maxDepth:2}).run(url('s'))
  assert.equal(result.pages.get(url('x')).depth,2)
  assert.equal(result.pages.get(url('x')).parent,url('b'))
  assert.equal(result.skipped,0)
})
test('aborting during the pause never starts a second load',async()=>{
  const stop=new AbortController(), read=[]
  const crawler=createCrawler({delay:500,load:u=>{read.push(u); return {}}})
  const result=crawler.run([url('a'),url('b')],{signal:stop.signal})
  await wait(10)
  stop.abort()
  assert.equal((await result).status,'cancelled')
  assert.deepEqual(read,[url('a')])
})
test('parallel options from earlier versions give a migration message',()=>{
  for(const option of [{concurrency:2},{perHost:2}]){
    assert.throws(()=>createCrawler({...option,load:()=>({})}),/one page at a time/)
  }
})
test('a failed page is reported and does not end the crawl',async()=>{
  const out = await createCrawler({load:site({s:['gone','b'],b:[]})}).run(url('s'))
  assert.deepEqual(names(out.pages),['s','b'])
  assert.equal(out.failed.get(url('gone')).message,'404'); assert.equal(out.status,'done')
})
test('follow filters links and never the starting pages',async()=>{
  const out = await createCrawler({load:site({s:['a','b'],a:[],b:[]}),follow:u => u.endsWith('b')}).run(url('s'))
  assert.deepEqual(names(out.pages),['s','b']); assert.equal(out.skipped,1)
})
test('an abort ends the crawl at once and keeps what was read',async()=>{
  const stop = new AbortController()
  const going = createCrawler({load:site({s:['a'],a:[]},{a:5000})}).run(url('s'),{signal:stop.signal})
  await wait(15); stop.abort()
  const began = performance.now(), out = await going
  assert.ok(performance.now()-began < 200)
  assert.equal(out.status,'cancelled'); assert.deepEqual(names(out.pages),['s'])
})
test('events tell the story in order',async()=>{
  const seen = []
  await createCrawler({load:site({s:['a','s'],a:[]}),onEvent:e => seen.push(e.type+' '+e.url.at(-1))}).run(url('s'))
  assert.deepEqual(seen,['found s','reading s','read s','found a','reading a','read a'])
})
test('cycles, repeated links and tracking parameters load a page once',async()=>{
  let loads = 0
  const load = async () => (loads++, {links:[url('s'),url('s')+'#x',url('s')+'?utm_medium=y']})
  await createCrawler({load,maxDepth:9}).run([url('s'),url('s')])
  assert.equal(loads,1)
})
test('bad options are refused',()=>{
  const load = () => ({})
  assert.throws(()=>createCrawler(),/load/); assert.throws(()=>createCrawler({load,strategy:'random'}),/strategy/)
  for (const bad of [{concurrency:0},{perHost:1.5},{maxPages:-1},{maxDepth:-1},{delay:NaN}]) assert.throws(()=>createCrawler({load,...bad}),RangeError)
})
test('robots: the longest rule wins and allow wins a tie',()=>{
  const r = parseRobots('User-agent: *\nDisallow: /private\nAllow: /private/open\nDisallow: /tie\nAllow: /tie\nCrawl-delay: 2')
  assert.equal(r.allows('https://a.test/private/x'),false); assert.equal(r.allows('https://a.test/private/open/y'),true)
  assert.equal(r.allows('https://a.test/tie'),true); assert.equal(r.allows('https://a.test/'),true); assert.equal(r.delay,2000)
})
test('robots: a named group replaces the general one, and groups can share rules',()=>{
  const text = 'User-agent: *\nDisallow: /\n\nUser-agent: swarmbot\nUser-agent: other\nDisallow: /slow # comment'
  assert.equal(parseRobots(text,'SwarmBot/1.0').allows('/fast'),true); assert.equal(parseRobots(text,'SwarmBot/1.0').allows('/slow/1'),false)
  assert.equal(parseRobots(text,'somebody').allows('/fast'),false)
})
test('robots: wildcards, end marks and empty rules',()=>{
  const r = parseRobots('User-agent: *\nDisallow: /*.pdf$\nDisallow: /a*b\nDisallow:')
  assert.equal(r.allows('/x/file.pdf'),false); assert.equal(r.allows('/x/file.pdf?v=1'),true)
  assert.equal(r.allows('/a--b/c'),false); assert.equal(r.allows('/a--c'),true)
  assert.equal(parseRobots('').allows('/any'),true)
})
