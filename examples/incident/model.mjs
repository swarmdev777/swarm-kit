// Thirty minutes of made-up telemetry with one planted cause, and the checks that
// look for it. The checks never read the planted answer.
import {random} from '../random.mjs'

export const services = {
  web:['api'],api:['auth','orders','search'],orders:['payments','stock'],auth:[],search:[],payments:[],stock:[]
}
const faults = [
  ['connection pool exhausted (max 20)','pool size lowered'],['upstream certificate expired','certificate bundle replaced'],
  ['column "region" does not exist','schema change'],['request body larger than 1 MB','payload format changed']
]
const noise = ['cache miss, refilled','slow client, closed','retrying once','config reloaded','health check ok']
export const MINUTES = 30

export function makeIncident(seed) {
  const r = random(seed), names = Object.keys(services), root = r.pick(['auth','search','payments','stock','orders']), at = Math.floor(r.between(13,22))
  const [error,change] = r.pick(faults), version = () => `${1+Math.floor(r()*4)}.${Math.floor(r()*30)}.${Math.floor(r()*9)}`
  const hit = new Set([root])
  for (let grew = true; grew;) { grew = false; for (const n of names) if (!hit.has(n) && services[n].some(d => hit.has(d))) { hit.add(n); grew = true } }
  const metrics = Object.fromEntries(names.map(name => {
    const base = r.between(40,140), delay = name === root ? 0 : 1
    return [name,Array.from({length:MINUTES},(_,m) => {
      const bad = hit.has(name) && m >= at+delay
      return Math.round(base*(1+(r()-.5)*.22)*(bad ? r.between(2.6,4) : 1))
    })]
  }))
  const deploys = [{service:root,minute:at-1,version:version(),note:change}]
  // Other releases that day, near and far. They are innocent.
  for (const name of names) if (name !== root && r() < .6) deploys.push({service:name,minute:Math.floor(r.between(1,at-1)),version:version(),note:r.pick(['copy change','dependency update','new flag, off','log format'])})
  const logs = []
  for (const name of names) for (let m = 0; m < MINUTES; m++) {
    if (r() < .35) logs.push({service:name,minute:m,level:'info',text:r.pick(noise)})
    if (r() < .05) logs.push({service:name,minute:m,level:'error',text:'client went away'})
    if (hit.has(name) && m >= at && r() < .9) logs.push({service:name,minute:m,level:'error',text:name === root ? error : `call to ${services[name].find(d => hit.has(d))} timed out after ${900+Math.floor(r()*200)} ms`})
  }
  logs.sort((a,b) => a.minute-b.minute)
  return {seed,metrics,deploys:deploys.sort((a,b) => a.minute-b.minute),logs,answer:{root,version:deploys.find(d => d.service === root).version,error}}
}

const mean = list => list.reduce((a,b) => a+b,0)/list.length
// When did a service leave its own normal range and stay outside?
export function findOnsets({metrics}) {
  const out = {}
  for (const [name,values] of Object.entries(metrics)) {
    const calm = values.slice(0,10), m = mean(calm), spread = Math.sqrt(mean(calm.map(v => (v-m)**2))), line = m+Math.max(6*spread,m*.5)
    const from = values.findIndex((_,i) => values.slice(i,i+3).length === 3 && values.slice(i,i+3).every(v => v > line))
    if (from >= 0) out[name] = {minute:from,times:mean(values.slice(from))/m}
  }
  return out
}
// The service to blame is slow although everything it calls is healthy.
export const findRoot = onsets => Object.keys(onsets).filter(n => !services[n].some(d => d in onsets)).sort((a,b) => onsets[a].minute-onsets[b].minute)[0]
export function findDeploys({deploys}, onsets) {
  const first = Math.min(...Object.values(onsets).map(o => o.minute))
  return deploys.filter(d => d.minute <= first && d.minute >= first-5)
}
// Errors that are new since the trouble began, numbers removed, most frequent first.
export function findErrors({logs}, onsets) {
  const first = Math.min(...Object.values(onsets).map(o => o.minute)), seen = new Set(), counts = new Map()
  for (const {level,minute,text,service} of logs) {
    if (level !== 'error') continue
    const key = service+'|'+text.replace(/\d+/g,'#')
    if (minute < first) seen.add(key)
    else if (!seen.has(key)) counts.set(key,{service,text,count:(counts.get(key)?.count ?? 0)+1})
  }
  return [...counts.values()].sort((a,b) => b.count-a.count)
}
export function conclude({root,deploys,errors}) {
  const deploy = deploys.find(d => d.service === root), error = errors.find(e => e.service === root)
  return {root,deploy,error,sure:Boolean(root && deploy && error)}
}
