// Small canvas overlay for the public examples. Every verb uses the same
// pointer. A carry can also travel from a second element in a straight line.
const colors = ['#ff7348', '#389eff', '#2ed6ab', '#a383ff', '#ffc255']
const pointer = 'M0 0 L3 18 L7 13 L11 21 L15 19 L11 11 L18 11 Z'

export function createCursors(layer, {root=layer.parentElement, cast={}, reducedMotion=false}={}) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d'), arrow = new Path2D(pointer)
  const oldEvents = layer.style.pointerEvents
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  canvas.setAttribute('aria-hidden','true')
  layer.style.pointerEvents = 'none'
  layer.append(canvas)
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const active = new Map(), palette = new Map()
  for (const [name, color] of Object.entries(cast)) palette.set(name.toLowerCase(), color)
  let frame, closed = false
  const still = () => closed || !ctx || document.hidden || motion.matches || reducedMotion

  function clear() {
    cancelAnimationFrame(frame)
    frame = 0
    for (const item of active.values()) item.finish()
    ctx?.clearRect(0,0,canvas.width,canvas.height)
  }
  function draw(now) {
    frame = 0
    if (still()) return clear()
    const box = canvas.getBoundingClientRect()
    if (!box.width || !box.height) return clear()
    const scale = Math.min(devicePixelRatio || 1, 2, 2400/Math.max(box.width,box.height))
    const w = Math.round(box.width*scale), h = Math.round(box.height*scale)
    if (w !== canvas.width || h !== canvas.height) {
      canvas.width = w
      canvas.height = h
    }
    ctx.setTransform(scale,0,0,scale,0,0)
    ctx.clearRect(0,0,box.width,box.height)
    ctx.font = 'bold 12px system-ui'
    for (const [name, item] of active) {
      const progress = Math.max(0,(now-item.start)/item.ms)
      if (progress >= 1 || !item.to.isConnected) { item.finish(); continue }
      const b = item.to.getBoundingClientRect()
      const a = item.from?.getBoundingClientRect() ?? b
      const t = Math.min(1,progress*1.5)
      const x = a.left+(b.left-a.left)*t-box.left+Math.min(16,b.width/2)
      const y = a.top+(b.top-a.top)*t-box.top+Math.min(12,b.height/2)
      const color = item.failed ? '#ff5050' : palette.get(name)
      ctx.strokeStyle = color
      ctx.lineWidth = 2
      ctx.strokeRect(b.left-box.left,b.top-box.top,b.width,b.height)
      ctx.save()
      ctx.translate(x,y)
      ctx.fillStyle = color
      ctx.strokeStyle = '#111827'
      ctx.stroke(arrow)
      ctx.fill(arrow)
      ctx.restore()
      const width = Math.min(ctx.measureText(item.text).width+16,box.width)
      const left = Math.max(0,Math.min(x+13,box.width-width)), top = Math.max(0,Math.min(y+15,box.height-22))
      ctx.fillStyle = '#101522'
      ctx.fillRect(left,top,width,22)
      ctx.fillStyle = color
      ctx.fillRect(left,top,4,22)
      ctx.fillStyle = '#ffffff'
      ctx.fillText(item.text,left+9,top+15,Math.max(1,width-14))
    }
    if (active.size) frame = requestAnimationFrame(draw)
  }

  function play(cue,signal) {
    if (still() || !cue || signal?.aborted || cue.ms===0) return Promise.resolve()
    const target = key => key && root.querySelector('[data-target="'+CSS.escape(String(key))+'"]')
    const to = target(cue.to) || target(cue.targets?.[0]) || target(cue.from)
    const key = String(cue.actor || 'cursor').toLowerCase()
    active.get(key)?.finish()
    if (!to) return Promise.resolve()
    if (!palette.has(key)) palette.set(key,colors[palette.size % colors.length])
    const from = cue.verb==='carry' ? target(cue.from) : null
    const failed = cue.verb==='fail'
    const value = failed ? '× failed' : cue.value ?? (cue.verb==='check' ? '✓' : '')
    const text = [cue.actor || 'cursor', String(value)].filter(Boolean).join(' · ').slice(0,36)
    const ms = Math.max(1,Math.min(6000,Number(cue.ms) || 750))
    return new Promise(resolve => {
      function finish() {
        signal?.removeEventListener('abort',finish)
        active.delete(key)
        resolve()
      }
      active.set(key,{from,to,text,failed,start:performance.now(),ms,finish})
      signal?.addEventListener('abort',finish,{once:true})
      if (!frame) frame = requestAnimationFrame(draw)
    })
  }
  const change = () => { if (still()) clear() }
  document.addEventListener('visibilitychange',change)
  motion.addEventListener('change',change)
  return {play, clear, still, destroy() {
    if (closed) return
    closed = true
    clear()
    motion.removeEventListener('change',change)
    document.removeEventListener('visibilitychange',change)
    canvas.remove()
    layer.style.pointerEvents = oldEvents
  }}
}
