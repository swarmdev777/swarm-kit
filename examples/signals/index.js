// A stream of trades goes into a screen. When a rule starts to hold, a crew checks
// that name and files a finding. The market is generated, the checks are not staged.
import {createScreen, createCrew} from '../../src/index.js'
import {makeTape, rules, move, names, LENGTH} from './market.mjs'

const $ = s => document.querySelector(s), WINDOW = 20_000
const cards = new Map(names.map(key => {
  const card = document.createElement('section')
  card.className = 'pair'; card.dataset.target = 'pair-'+key
  card.innerHTML = `<header><b>${key}</b><span></span></header><canvas></canvas><footer><span></span><span></span></footer>`
  $('.grid').append(card)
  return [key,card]
}))
let seed = 7, speed = 4, playing = true, tape, screen, history, next, now, last = 0, queue = [], busy = false, crew, epoch = 0

function reset() {
  epoch++
  crew?.destroy()
  tape = makeTape(seed); screen = createScreen({window:WINDOW,rules}); history = new Map(names.map(n => [n,[]]))
  next = 0; now = 0; queue = []; busy = false; crew = null
  $('#log ol').replaceChildren(); $('#log>p').hidden = false
  $('nav output').textContent = 'Made-up market, seed '+seed
  for (const card of cards.values()) delete card.dataset.hot
}
function feed(until) {
  while (next < tape.length && tape[next].t <= until) {
    const trade = tape[next++]
    history.get(trade.key).push(trade)
    for (const alert of screen.push(trade)) {
      cards.get(alert.key).dataset.hot = ''
      // The evidence is what was known at that moment, not what came later.
      queue.push({...alert,events:history.get(alert.key).filter(e => e.t > alert.t-WINDOW)})
    }
  }
  screen.advance(until)
  for (const [key,card] of cards) if (!screen.active(key).length && !queue.some(a => a.key === key)) delete card.dataset.hot
}
const checks = alert => [
  {id:'flow',actor:'Pim',at:'pair-'+alert.key,verb:'mark',run:() => {
    const buys = alert.events.filter(e => e.value > 0).length
    return {buys,sells:alert.events.length-buys,net:alert.events.reduce((n,e) => n+e.value,0)}
  }},
  {id:'actors',actor:'Odile',at:'pair-'+alert.key,verb:'check',run:() => {
    const sums = new Map()
    for (const e of alert.events) sums.set(e.actor,(sums.get(e.actor) ?? 0)+Math.abs(e.value))
    const total = [...sums.values()].reduce((a,b) => a+b,0), [name,most] = [...sums].sort((a,b) => b[1]-a[1])[0]
    return {count:sums.size,name,share:most/total}
  }},
  {id:'finding',actor:'Pim',needs:['flow','actors'],at:'pair-'+alert.key,to:'log',verb:'point',say:() => alert.rule,run:({deps:{flow,actors}}) => {
    const change = move(alert.events)
    return `${alert.note}. ${flow.buys} buys, ${flow.sells} sells from ${actors.count} actors, price ${change < 0 ? '' : '+'}${(change*100).toFixed(1)}%. ` +
      (actors.share > .5 ? `Without ${actors.name} little is left.` : 'No single actor leads.')
  }}
]
async function investigate() {
  if (busy || !queue.length) return
  busy = true
  const alert = queue.shift(), mine = epoch
  const team = crew = createCrew('#desk',checks(alert),{pace:.35})
  const {status,values} = await team.run()
  team.destroy()
  if (mine !== epoch) return
  busy = false
  if (status !== 'done') return
  const item = document.createElement('li'), name = document.createElement('b'), time = document.createElement('small'), text = document.createElement('p')
  name.textContent = alert.key; time.textContent = alert.rule+' · '+(alert.t/1000).toFixed(0)+' s'; text.textContent = values.finding
  item.append(time,name,text); $('#log ol').prepend(item); $('#log>p').hidden = true
}
function draw() {
  for (const [key,card] of cards) {
    const trades = history.get(key).filter(e => e.t > now-60_000), stats = screen.stats(key), canvas = card.querySelector('canvas')
    if (trades.length < 2) continue
    const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(2,devicePixelRatio)
    if (canvas.width !== Math.round(w*k)) { canvas.width = w*k; canvas.height = h*k }
    const g = canvas.getContext('2d'), prices = trades.map(e => e.price), lo = Math.min(...prices), hi = Math.max(...prices)
    g.setTransform(k,0,0,k,0,0); g.clearRect(0,0,w,h)
    g.beginPath()
    trades.forEach((e,i) => g[i ? 'lineTo' : 'moveTo']((e.t-now+60_000)/60_000*w,h-4-(e.price-lo)/(hi-lo || 1)*(h-8)))
    const change = move(trades)
    g.strokeStyle = change < 0 ? '#ff917c' : '#66e1ab'; g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke()
    const [price,left,right] = card.querySelectorAll('span')
    price.textContent = trades.at(-1).price.toFixed(3); price.className = change < 0 ? 'down' : 'up'
    left.textContent = (stats?.count ?? 0)+' trades'; right.textContent = 'top '+Math.round((stats?.share ?? 0)*100)+'%'
  }
  $('progress').value = now/LENGTH
}
function tick(time) {
  const dt = Math.min(100,time-last); last = time
  if (playing && now < LENGTH) { now = Math.min(LENGTH,now+dt*speed); feed(now); draw() }
  investigate()
  if (now >= LENGTH && playing) { playing = false; $('#play').textContent = 'Again' }
  requestAnimationFrame(tick)
}
$('#play').onclick = () => {
  if (now >= LENGTH) reset()
  playing = !playing; $('#play').textContent = playing ? 'Pause' : 'Play'
}
$('#speed').onclick = () => { speed = {1:4,4:12,12:1}[speed]; $('#speed').textContent = 'Speed '+speed+'×' }
$('#seed').onclick = () => { seed++; reset(); playing = true; $('#play').textContent = 'Pause' }
reset(); requestAnimationFrame(tick)
