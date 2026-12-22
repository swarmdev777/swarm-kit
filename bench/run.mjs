// Small, repeatable workloads. Prints the median of nine rounds.
import {createWorkflow, createCrawler, createMemory, createScreen, createQueue, createBus} from '../src/index.js'

let seed = 5
const r = () => (seed = seed*48271%2147483647)/2147483647
const words = Array.from({length:4000},() => Array.from({length:3+r()*7|0},() => String.fromCharCode(97+r()*26|0)).join(''))
const text = n => Array.from({length:n},() => words[Math.floor(r()**2*words.length)]).join(' ')
const documents = Array.from({length:2000},(_,id) => ({id,title:text(4),text:text(200)}))
const full = createMemory(documents), queries = Array.from({length:200},() => text(3))
const graph = Array.from({length:200},(_,i) => ({id:'t'+i,needs:i ? ['t'+Math.floor(r()*i)] : [],run:() => i}))
const events = Array.from({length:20_000},(_,i) => ({key:'k'+i%50,t:i*10,value:r()*5,actor:'a'+(r()*30|0)}))

const cases = [
  ['Workflow, 200 tasks with one dependency each','run',1,() => createWorkflow(graph,{concurrency:8}).run()],
  ['Crawl, 1,000 pages held in memory','run',1,() => createCrawler({maxPages:1000,maxDepth:99,
    load:url => { const n = +url.split('/').at(-1); return {links:[1,2,3].map(k => 'https://a.test/'+(n*3+k))} }}).run('https://a.test/0')],
  ['Memory, index 2,000 pages of 200 words','run',1,() => createMemory(documents)],
  ['Memory, search three words in 2,000 pages','query',200,() => queries.forEach(q => full.search(q))],
  ['Screen, 20,000 events on 50 streams, 1 minute window','event',20_000,() => {
    const screen = createScreen({window:60_000,rules:[{id:'x',when:s => s.count > 200},{id:'y',when:s => s.share > .5}]})
    events.forEach(e => screen.push(e))
  }],
  ['Queue, 5,000 jobs with priorities','job',5000,async () => { const q = createQueue({concurrency:16,work:n => n}); for (let i = 0; i < 5000; i++) q.add(i,{priority:i%5}); await q.idle() }],
  ['Bus, 20,000 messages to 50 listeners','message',20_000,() => { const bus = createBus(); let n = 0; for (let i = 0; i < 50; i++) bus.subscribe('a.'+i%10+'.*',() => n++); for (let i = 0; i < 20_000; i++) bus.publish('a.'+i%20+'.x',i) }]
]
console.log('| Workload | Median |\n| --- | --- |')
for (const [name,unit,count,act] of cases) {
  const times = []
  for (let i = 0; i < 10; i++) { const start = performance.now(); await act(); if (i) times.push((performance.now()-start)/count) }
  const ms = times.sort((a,b) => a-b)[4]
  console.log(`| ${name} | ${ms < .1 ? (ms*1000).toFixed(1)+' µs' : ms.toFixed(ms < 10 ? 2 : 0)+' ms'} per ${unit} |`)
}
