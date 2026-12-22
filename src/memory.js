// A small full-text index in memory, ranked with BM25. It finds words, not meaning.
const K = 1.4, B = .72
export const tokens = text => (String(text).toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+/gu) ?? [])

export function createMemory(documents=[]) {
  const docs = new Map(), index = new Map()
  let total = 0

  function add({id, title='', text='', ...rest}) {
    if (id === undefined || id === null || id === '') throw new TypeError('A document needs an id')
    remove(id)
    const counts = new Map()
    // A word in the title counts three times.
    for (const [list,weight] of [[tokens(title),3],[tokens(text),1]])
      for (const word of list) counts.set(word,(counts.get(word) ?? 0)+weight)
    const size = [...counts.values()].reduce((a,b) => a+b,0)
    docs.set(id,{id,title,text,...rest,size,words:[...counts.keys()]})
    total += size
    for (const [word,n] of counts) {
      if (!index.has(word)) index.set(word,new Map())
      index.get(word).set(id,n)
    }
  }
  function remove(id) {
    const doc = docs.get(id)
    if (!doc) return false
    for (const word of doc.words) {
      const list = index.get(word)
      list.delete(id)
      if (!list.size) index.delete(word)
    }
    total -= doc.size
    return docs.delete(id)
  }
  // The stretch of text that holds the most different search words.
  function excerpt(text, words, length=180) {
    const lower = text.toLowerCase(), spots = []
    for (const word of words) {
      for (let at = lower.indexOf(word), n = 0; at >= 0 && n < 40; at = lower.indexOf(word,at+1), n++) spots.push([at,word])
    }
    if (!spots.length) return text.slice(0,length).trim()
    let best = spots[0][0], most = 0
    for (const [at] of spots) {
      const found = new Set(spots.filter(s => s[0] >= at && s[0]+s[1].length <= at+length).map(s => s[1])).size
      if (found > most || found === most && at < best) { most = found; best = at }
    }
    let from = Math.max(0,best-40)
    if (from) from = lower.indexOf(' ',from)+1 || from
    const piece = text.slice(from,from+length).trim()
    return (from ? '…' : '')+piece+(from+length < text.length ? '…' : '')
  }
  function search(query, {limit=10, filter}={}) {
    const words = [...new Set(tokens(query))], scores = new Map(), mean = total/docs.size || 1
    for (const word of words) {
      const list = index.get(word)
      if (!list) continue
      const rare = Math.log(1+(docs.size-list.size+.5)/(list.size+.5))
      for (const [id,n] of list) {
        const score = rare*n*(K+1)/(n+K*(1-B+B*docs.get(id).size/mean))
        const entry = scores.get(id) ?? {score:0,matched:[]}
        entry.score += score; entry.matched.push(word); scores.set(id,entry)
      }
    }
    return [...scores].map(([id,hit]) => {
      const {size, words:_, ...doc} = docs.get(id)
      return {...hit,doc}
    }).filter(hit => !filter || filter(hit.doc))
      .sort((a,b) => b.score-a.score || (String(a.doc.id) < String(b.doc.id) ? -1 : 1))
      .slice(0,limit)
      .map(hit => ({id:hit.doc.id, score:hit.score, matched:hit.matched, excerpt:excerpt(hit.doc.text,hit.matched), doc:hit.doc}))
  }
  const plain = ({size, words, ...doc}) => doc
  documents.forEach(add)
  return {add, remove, search,
    get:id => docs.has(id) ? plain(docs.get(id)) : undefined,
    get size() { return docs.size },
    toJSON:() => [...docs.values()].map(plain)}
}
