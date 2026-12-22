// A made-up site held in memory, with faults planted in it, and the audit that finds
// them from the crawl result alone.
import {random} from '../random.mjs'

export const home = 'https://lantern.example/'
export function makeSite(seed) {
  const r = random(seed), pages = new Map(), sections = ['guide','shop','journal','help']
  const add = (path, title, links=[]) => { pages.set(home+path,{title,links:links.map(l => home+l)}); return path }
  add('','Lantern',sections)
  for (const name of sections) {
    const count = 4+Math.floor(r()*4), items = Array.from({length:count},(_,i) => `${name}/${i+1}`)
    add(name,name[0].toUpperCase()+name.slice(1),['',...items])
    items.forEach((path,i) => add(path,`${name} ${i+1}`,['',name,...(i+1 < count ? [items[i+1]] : [])]))
  }
  const all = [...pages.keys()].filter(u => u.split('/').length > 4), broken = new Set(), planted = {broken:[],untitled:[],deep:[],alone:[]}
  while (broken.size < 2+Math.floor(r()*2)) {
    const from = r.pick(all), to = home+r.pick(['old-prices','2019/sale','team/jobs','press-kit'])
    if (!broken.has(to)) { broken.add(to); pages.get(from).links.push(to); planted.broken.push(to) }
  }
  const untitled = r.pick(all); pages.get(untitled).title = ''; planted.untitled.push(untitled)
  let last = r.pick(all)
  for (let i = 1; i <= 3; i++) { const next = home+'archive/'+i; pages.set(next,{title:'Archive '+i,links:[home]}); pages.get(last).links.push(next); last = next }
  planted.deep.push(last)
  pages.set(home+'campaign',{title:'Spring campaign',links:[home]}); planted.alone.push(home+'campaign')
  return {pages,planted}
}
export function audit({pages,failed,links}, known, {deep=4}={}) {
  const to = new Set(links.map(l => l[1]))
  return {
    broken:[...failed.keys()].map(url => ({url,from:links.filter(l => l[1] === url).map(l => l[0])})),
    untitled:[...pages.values()].filter(p => !p.title).map(p => p.url),
    deep:[...pages.values()].filter(p => p.depth > deep).map(p => p.url),
    // In the site's own list of pages, but no link leads there.
    alone:known.filter(url => !pages.has(url) && !failed.has(url) && !to.has(url))
  }
}
