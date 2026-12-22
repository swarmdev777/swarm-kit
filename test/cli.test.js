import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const root = fileURLToPath(new URL('..',import.meta.url))
const cli = (...args) => { const r = spawnSync(process.execPath,['bin/swarm-kit.mjs',...args],{cwd:root,encoding:'utf8'}); return {code:r.status,out:r.stdout,err:r.stderr} }
const file = text => { const path = join(mkdtempSync(join(tmpdir(),'swarm-cli-')),'t.mjs'); writeFileSync(path,text); return path }
test('run prints a timeline and ends with 0',()=>{
  const {code,out} = cli('run','examples/cli/plan.mjs'); assert.equal(code,0); assert.match(out,/11 words, mostly: the, lamp/); assert.match(out,/^done in \d+ ms/m); assert.match(out,/longest chain: split > (total|common) > report/)
})
test('a failed task ends with 1 and names the error',()=>{
  const f = file("export const tasks=[{id:'a',run(){throw new Error('no disk')}},{id:'b',needs:['a'],run(){}}]"), {code,out} = cli('run',f)
  assert.equal(code,1); assert.match(out,/× a a?.*no disk/); assert.match(out,/– b/)
})
test('inputs arrive as JSON or text, and --json prints nothing else',()=>{
  const f = file("export const tasks=[{id:'a',run:({input})=>input},{id:'b',run:({input})=>input}]"), {code,out} = cli('run',f,'-i','a={"n":1}','-i','b=a=b','--json')
  assert.equal(code,0); assert.deepEqual(JSON.parse(out).values,{a:{n:1},b:'a=b'})
})
test('graph and check run nothing',()=>{
  const f = file("export const tasks=[{id:'a',run(){console.log('RAN')}},{id:'b',needs:['a'],run(){}}]")
  assert.match(cli('graph',f).out,/^graph LR[\s\S]*n0 --> n1/); assert.equal(cli('check',f).out,'2 tasks, no problems\n')
})
test('mistakes are explained',()=>{
  assert.equal(cli('check',file("export const tasks=[{id:'a',needs:['b'],run(){}}]")).err,'- Unknown dependency b\n')
  assert.equal(cli('check',file("export const tools={};export const plan={steps:[{id:'a',tool:'x'}]}")).err,'- a uses the unknown tool x\n')
  for (const args of [['dance'],['run'],['run','nowhere.mjs'],['run','examples/cli/plan.mjs','-i','x'],['run','--what']]) { const {code,err} = cli(...args); assert.equal(code,2,args.join(' ')); assert.ok(err.length > 5) }
  assert.match(cli('--help').out,/^Usage/)
})
