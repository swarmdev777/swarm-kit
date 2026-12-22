// A bounded crawler. It decides what to read next and never touches the network
// itself: `load(url)` is yours, so the same crawl runs over HTTP, files or a Map.
const tracking = /^(?:utm_\w+|fbclid|gclid|mc_[ce]id|igshid|ref_src)$/i

// One spelling per page, or null for anything that is not a plain web address.
export function canonical(address, base) {
  let url
  try { url = new URL(address, base) } catch { return null }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password) return null
  url.hash = ''
  for (const key of [...url.searchParams.keys()]) if (tracking.test(key)) url.searchParams.delete(key)
  if (!url.searchParams.size) url.search = ''
  url.hostname = url.hostname.replace(/\.$/,'')
  return url.href
}

// Text, headings and links of a page. Browser only. Nothing in the page runs or loads.
export function parsePage(html, url) {
  const page = new DOMParser().parseFromString(html,'text/html')
  page.querySelectorAll('script,style,noscript,iframe,template,svg').forEach(node => node.remove())
  const clean = node => node.textContent.replace(/\s+/g,' ').trim()
  const links = [...new Set([...page.querySelectorAll('a[href]')].map(a => canonical(a.getAttribute('href'),url)).filter(Boolean))]
  // Menus give links, but their words are not part of the article.
  page.querySelectorAll('nav,footer').forEach(node => node.remove())
  const kinds = {H1:'h',H2:'h',H3:'h',H4:'h',LI:'li',PRE:'pre',BLOCKQUOTE:'blockquote'}
  const blocks = [...page.querySelectorAll('h1,h2,h3,h4,p,li,pre,blockquote')]
    .filter(node => !node.parentElement.closest('li,blockquote'))
    .map(node => [kinds[node.tagName] ?? 'p', node.tagName === 'PRE' ? node.textContent.trimEnd() : clean(node)])
    .filter(([,text]) => text)
  return {title:clean(page.querySelector('h1') ?? page.querySelector('title') ?? page.body), blocks, text:blocks.map(b => b[1]).join('\n'), links}
}

// Rules for one crawler from a robots.txt file. The longest matching rule wins,
// and "allow" wins a tie, as in RFC 9309.
export function parseRobots(text, agent='*') {
  const groups = []
  let open = null
  for (const raw of String(text).split(/\r?\n/)) {
    const [, key, value] = raw.replace(/#.*/,'').match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i) ?? []
    if (!key) continue
    const name = key.toLowerCase()
    if (name === 'user-agent') {
      if (!open || open.rules.length || open.delay) groups.push(open = {agents:[],rules:[],delay:0})
      open.agents.push(value.toLowerCase())
    } else if (open && (name === 'allow' || name === 'disallow') && value) {
      const pattern = value.replace(/[.+?^${}()|[\]\\]/g,'\\$&').replaceAll('*','.*').replace(/\\\$$/,'$')
      open.rules.push({allow:name === 'allow', size:value.length, test:new RegExp('^'+pattern)})
    } else if (open && name === 'crawl-delay' && Number(value) > 0) open.delay = Number(value)*1000
  }
  const me = agent.toLowerCase()
  const mine = groups.filter(g => g.agents.some(a => a !== '*' && me.includes(a)))
  const chosen = mine.length ? mine : groups.filter(g => g.agents.includes('*'))
  const rules = chosen.flatMap(g => g.rules)
  return {
    delay:Math.max(0,...chosen.map(g => g.delay)),
    allows(address) {
      const {pathname, search} = new URL(address,'https://x.invalid')
      const best = rules.filter(r => r.test.test(pathname+search))
        .sort((a,b) => b.size-a.size || b.allow-a.allow)[0]
      return best?.allow ?? true
    }
  }
}

// A single reader with a list of links. The caller owns all I/O.
export function createCrawler({load, strategy='breadth', maxPages=100, maxDepth=3,
  delay=0, follow=()=>true, onEvent, concurrency=1, perHost=1}={}) {
  if (typeof load !== 'function') throw new TypeError('Provide a load function')
  if (!['breadth','depth'].includes(strategy)) throw new RangeError('Unknown strategy')
  if (concurrency!==1 || perHost!==1)
    throw new RangeError('The crawler reads one page at a time. Remove concurrency and perHost.')
  if (!Number.isInteger(maxPages) || maxPages<1 || !Number.isInteger(maxDepth) || maxDepth<0)
    throw new RangeError('Invalid page or depth limit')
  if (!Number.isFinite(delay) || delay<0) throw new RangeError('Invalid delay')

  async function run(starts,{signal}={}) {
    const pages = new Map(), failed = new Map(), links = [], pending = []
    const seen = new Set(), excluded = new Set(), began = performance.now()
    const emit = (type,node,more) => onEvent?.({type,...node,...more,ms:Math.round(performance.now()-began)})
    function add(list, parent=null, depth=0) {
      const batch = []
      for (const address of list) {
        const url = canonical(address,parent ?? undefined)
        if (!url) continue
        if (parent) links.push([parent,url])
        if (seen.has(url)) continue
        const node = {url,parent,depth}
        if (depth>maxDepth || (parent && !follow(url,node))) {
          if (!excluded.has(url)) emit('skipped',node)
          excluded.add(url)
          continue
        }
        // A later, shorter route may make a skipped link reachable.
        excluded.delete(url)
        seen.add(url)
        batch.push(node)
        emit('found',node)
      }
      if (strategy==='depth') pending.unshift(...batch)
      else pending.push(...batch)
    }
    let stop, timer
    const cancelled = new Promise(resolve => { stop = () => resolve() })
    signal?.addEventListener('abort',stop,{once:true})
    try {
      if (!signal?.aborted) add([].concat(starts))
      while (!signal?.aborted && pending.length && pages.size+failed.size<maxPages) {
        if (delay && (pages.size || failed.size)) {
          await Promise.race([new Promise(done => { timer=setTimeout(done,delay) }),cancelled])
          if (signal?.aborted) break
        }
        const node = pending.shift()
        emit('reading',node)
        if (signal?.aborted) break
        let page
        try {
          const request = load(node.url,{depth:node.depth,parent:node.parent,signal})
          page = await Promise.race([request,cancelled])
        } catch (error) {
          if (signal?.aborted) break
          failed.set(node.url,error)
          emit('failed',node,{error})
          continue
        }
        if (signal?.aborted) break
        pages.set(node.url,{...page,...node})
        emit('read',node,{page})
        if (!signal?.aborted) add(page?.links ?? [],node.url,node.depth+1)
      }
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort',stop)
    }
    const status = signal?.aborted ? 'cancelled' : pending.length ? 'limited' : 'done'
    return {status,pages,failed,links,waiting:pending.length,skipped:excluded.size}
  }
  return {run}
}
