// swarm-kit run examples/cli/release.mjs
// A pretend release check over this very repository. The waits stand in for slow
// tools. The counts are real.
import {readdir, readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'

const root = fileURLToPath(new URL('../../',import.meta.url))
const wait = ms => new Promise(done => setTimeout(done,ms))
const list = async (dir, end) => (await readdir(root+dir,{recursive:true})).filter(f => f.endsWith(end)).map(f => root+dir+'/'+f)
const lines = async files => (await Promise.all(files.map(f => readFile(f,'utf8')))).reduce((n,t) => n+t.split('\n').length,0)

export const tasks = [
  {id:'source',actor:'reader',run:async () => { await wait(260); return await lines(await list('src','.js'))+' lines' }},
  {id:'tests',actor:'tester',run:async () => { await wait(620); const files = await list('test','.test.js'); return (await Promise.all(files.map(f => readFile(f,'utf8')))).join('\n').match(/^test\(/gm).length+' tests' }},
  {id:'docs',actor:'writer',run:async () => { await wait(180); return (await list('docs','.md')).length+' pages' }},
  {id:'changelog',actor:'writer',run:async () => { await wait(140); return (await readFile(root+'CHANGELOG.md','utf8')).match(/^## (\S+)/m)[1] }},
  {id:'bundle',actor:'reader',needs:['source'],run:async () => { await wait(340); return 'packed' }},
  {id:'notes',actor:'writer',needs:['docs','changelog'],run:async ({deps}) => { await wait(160); return `${deps.changelog}, ${deps.docs}` }},
  {id:'release',actor:'lead',needs:['tests','bundle','notes'],run:async ({deps}) => { await wait(120); return `${deps.notes}, ${deps.tests}` }}
]
