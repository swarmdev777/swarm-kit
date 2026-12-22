import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync, readFileSync, readdirSync} from 'node:fs'
import {dirname, join, relative} from 'node:path'
import {fileURLToPath} from 'node:url'
import * as kit from '../src/index.js'

const root = fileURLToPath(new URL('..',import.meta.url))
const docs = readdirSync(join(root,'docs'),{recursive:true}).filter(f => f.endsWith('.md')).map(f => join(root,'docs',f))
const files = [...docs,...['README.md','CONTRIBUTING.md','SECURITY.md','CHANGELOG.md'].map(f => join(root,f))]
const read = file => readFileSync(file,'utf8')
const slug = text => text.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu,'').trim().replace(/\s+/g,'-')

test('every link and picture in the docs leads somewhere',()=>{
  for (const file of files) {
    const text = read(file).replace(/```[\s\S]*?```/g,'')
    const targets = [...text.matchAll(/\]\(([^)\s]+)\)/g),...text.matchAll(/src="([^"]+)"/g)].map(m => m[1])
    for (const target of targets) {
      if (/^https?:/.test(target)) continue
      const [path,anchor] = target.split('#'), full = path ? join(dirname(file),path) : file
      assert.ok(existsSync(full),relative(root,file)+' links to '+target)
      if (anchor) assert.ok([...read(full).matchAll(/^#+\s+(.+)$/gm)].some(m => slug(m[1]) === anchor),relative(root,file)+' links to '+target)
    }
  }
})
test('every page can be reached from the index',()=>{
  const seen = new Set(), queue = [join(root,'docs/README.md')]
  for (const file of queue) {
    if (seen.has(file)) continue
    seen.add(file)
    for (const [,to] of read(file).matchAll(/\]\(([^)#\s]+\.md)[^)]*\)/g)) queue.push(join(dirname(file),to))
  }
  assert.deepEqual(docs.filter(f => !seen.has(f)),[])
})
test('every export is documented and typed, and the docs import nothing else',()=>{
  const text = docs.map(read).join('\n'), types = read(join(root,'src/index.d.ts'))
  for (const name of Object.keys(kit)) {
    assert.ok(text.includes(name),name+' is missing in docs'); assert.ok(types.includes('function '+name),name+' is missing in the types')
  }
  for (const [,names] of [...files.map(read).join('\n').matchAll(/import \{([^}]+)\} from '(?:swarm-kit|\.\/src\/index\.js)'/g)])
    for (const name of names.split(',')) assert.ok(name.trim() in kit,name+' does not exist')
})
test('every example is in the gallery, the list and the browser suite',()=>{
  const gallery = read(join(root,'index.html')), list = read(join(root,'docs/examples.md')).toLowerCase(), suite = read(join(root,'test/browser/run.mjs'))
  for (const {name} of readdirSync(join(root,'examples'),{withFileTypes:true}).filter(d => d.isDirectory() && d.name !== 'cli')) {
    assert.ok(gallery.includes(`examples/${name}/`),name); assert.ok(suite.includes(`examples/${name}/`),name)
    if (name !== 'starter') assert.ok(list.includes(({check:'page check',graph:'build graph',audit:'site audit'})[name] ?? name),name)
  }
})
