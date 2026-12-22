#!/usr/bin/env node
// swarm-kit run|graph|check FILE. FILE exports `tasks`, or `plan` with `tools`.
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {createWorkflow} from '../src/workflow.js'
import {compilePlan, checkPlan} from '../src/plan.js'
import {toMermaid, toText, criticalPath, measure} from '../src/trace.js'

const help = `Usage: swarm-kit <command> <file.mjs> [options]

  run     Run the tasks and print a timeline
  graph   Print the graph as Mermaid text
  check   Look for problems without running anything

  -i, --input id=value   Input for a task. JSON is read as JSON. Repeat for more
  -c, --concurrency n    Tasks at once (4)
      --json             Print the result as JSON and nothing else
  -h, --help`

const fail = (message, code=2) => { console.error(message); process.exit(code) }
let args
try {
  args = parseArgs({allowPositionals:true,options:{input:{type:'string',short:'i',multiple:true},concurrency:{type:'string',short:'c',default:'4'},json:{type:'boolean'},help:{type:'boolean',short:'h'}}})
} catch (error) { fail(error.message+'\n\n'+help) }
const {values:options, positionals:[command,file]} = args
if (options.help || !command) { console.log(help); process.exit(0) }
if (!['run','graph','check'].includes(command)) fail('Unknown command '+command+'\n\n'+help)
if (!file) fail('Which file?\n\n'+help)

let source
try { source = await import(pathToFileURL(resolve(file))) } catch (error) { fail('Cannot load '+file+': '+error.message) }
let tasks = source.tasks
if (!tasks && source.plan) {
  const problems = checkPlan(source.plan,source.tools ?? {})
  if (problems.length) fail(problems.map(p => '- '+p).join('\n'),1)
  tasks = compilePlan(source.plan,source.tools)
}
if (!tasks) fail(file+' exports neither tasks nor a plan')
let flow
try { flow = createWorkflow(tasks,{concurrency:Number(options.concurrency)}) } catch (error) { fail('- '+error.message,1) }

if (command === 'check') console.log(tasks.length+' tasks, no problems')
if (command === 'graph') console.log(toMermaid(tasks))
if (command === 'run') {
  const inputs = {...source.inputs}
  for (const pair of options.input ?? []) {
    const at = pair.indexOf('=')
    if (at < 1) fail('Write inputs as id=value, not '+pair)
    const text = pair.slice(at+1)
    try { inputs[pair.slice(0,at)] = JSON.parse(text) } catch { inputs[pair.slice(0,at)] = text }
  }
  const stop = new AbortController()
  process.once('SIGINT',() => stop.abort())
  const color = process.stdout.isTTY && !process.env.NO_COLOR, paint = (code, text) => color ? `\x1b[${code}m${text}\x1b[0m` : text
  const signs = {running:paint(36,'▸'),done:paint(32,'✓'),failed:paint(31,'×'),blocked:paint(90,'–'),cancelled:paint(33,'!'),reused:'='}
  let result
  try {
    result = await flow.run(inputs,{signal:stop.signal,onEvent:e => {
      if (options.json) return
      const note = e.status === 'failed' ? e.error?.message ?? e.error : e.status === 'done' && ['string','number'].includes(typeof e.value) ? String(e.value).split('\n')[0].slice(0,70) : ''
      console.log(`${paint(90,String(e.ms).padStart(6)+' ms')}  ${signs[e.status]} ${paint(1,e.id)}${e.actor ? paint(90,' '+e.actor) : ''}  ${note}`)
    }})
  } catch (error) { fail(error.message) }
  if (options.json) console.log(JSON.stringify({...result,errors:Object.fromEntries(Object.entries(result.errors).map(([k,e]) => [k,e?.message ?? String(e)]))},null,2))
  else {
    const {elapsed,busy,peak} = measure(result.events)
    console.log('\n'+toText(result.events)+'\n')
    console.log(`${result.status} in ${elapsed} ms, ${busy} ms of work, up to ${peak} at once`)
    console.log('longest chain: '+criticalPath(tasks,result.events).map(s => s.id).join(' > '))
  }
  process.exitCode = result.status === 'done' ? 0 : 1
}
