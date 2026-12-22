// A made-up market. Same seed, same tape. Each scenario is planted on purpose, so
// the rules can be checked against a known answer.
export const names = ['ALDER','BRINE','COMET','DUNE','EMBER','FJORD','GROVE','HALO']
export const scenarios = {COMET:'burst',DUNE:'whale',HALO:'slide'}
export const LENGTH = 150_000

export function random(seed) {
  let a = seed>>>0
  return () => {
    a = a+0x6D2B79F5|0
    let t = Math.imul(a^a>>>15,1|a)
    t = t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}
export function makeTape(seed=7) {
  const trades = []
  names.forEach((key,n) => {
    const r = random(seed*101+n), story = scenarios[key]
    const from = 40_000+r()*50_000
    let t = r()*3000, price = 1+r()*9
    while (t < LENGTH) {
      const live = t > from && t < from+26_000
      let buy = r() < .5, size = .4+r()*2, actor = key[0]+'-'+Math.floor(r()*26), gap = 900+r()*2600
      if (live && story === 'burst') { gap = 120+r()*260; buy = r() < .68 }
      if (live && story === 'whale') { gap = 500+r()*900; if (r() < .55) { actor = 'D-whale'; size = 6+r()*7; buy = true } }
      if (live && story === 'slide') { gap = 400+r()*700; buy = r() < .12; size *= 1.7 }
      price = Math.max(.05,price*(1+(buy ? 1 : -1)*Math.min(.05,size*.0045)))
      trades.push({key,t,value:buy ? size : -size,actor,price})
      t += gap
    }
  })
  return trades.sort((a,b) => a.t-b.t)
}
const first = (events, name) => events[0]?.[name] ?? 0
export const move = events => events.length ? events.at(-1).price/first(events,'price')-1 : 0
export const rules = [
  {id:'burst',cooldown:30_000,when:s => s.count >= 36,say:s => s.count+' trades in 20 s'},
  {id:'one actor',cooldown:30_000,when:s => s.count >= 8 && s.share > .6,say:s => s.leader+' made '+Math.round(s.share*100)+'% of the volume'},
  {id:'slide',cooldown:30_000,when:(s,{events}) => s.count >= 8 && move(events) < -.14,say:s => 'Falling, net flow '+s.sum.toFixed(1)}
]
