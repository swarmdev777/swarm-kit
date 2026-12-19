import {analyze, nodes, serialize} from './model.mjs'

const status = {pass:'Passed', fail:'Failed', blocked:'Blocked'}
const icons = {
  ship:'M12 2l8 18-8-4-8 4z M12 10v6',
  sky:'M19 16A9 9 0 0 1 8 3a9 9 0 1 0 11 13Z',
  hangar:'M3 20V9l9-6 9 6v11 M7 20v-9h10v9 M8 15h8',
  flight:'M3 12h4l3-8 4 16 3-8h4',
  release:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M8 5l9 4'
}
const icon = id => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7" aria-hidden="true"><path d="${icons[id]}"/></svg>`

function paths({id,deps,x,y}) {
  return deps.map(dep => {
    const source = nodes.find(n => n.id === dep)
    const mid = (x + source.x)/2
    return `<path vector-effect="non-scaling-stroke" data-from="${dep}" data-to="${id}" d="M ${source.x} ${source.y} C ${mid+5} ${source.y} ${mid-5} ${y} ${x} ${y}"/>`
  }).join('')
}

function sprite(asset) {
  if (!asset) return '<span class="rs-missing">?</span>'
  const colors = asset.role === 'ship'
    ? ['','#f4f7ff','#6cbbff','#ff7359','#ffc075'] : ['','#ffb589','#fc776c','#b34a6c']
  const cells = asset.pixels.flatMap((row,y) => [...row].map((pixel,x) =>
    pixel === '.' ? '' : `<rect x="${x}" y="${y}" width="1" height="1" fill="${colors[pixel]}"/>`))
  return `<svg viewBox="0 0 11 11" shape-rendering="crispEdges">${cells.join('')}</svg>`
}

function download(name,value) {
  const a = document.createElement('a')
  a.download = name
  a.href = URL.createObjectURL(new Blob([value], {type:'text/plain;charset=utf-8'}))
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href),1000)
}

export function mount(root,host) {
  const sheet = document.createElement('link')
  sheet.rel = 'stylesheet'
  sheet.href = new URL('style.css',import.meta.url).href
  document.head.append(sheet)
  const panel = document.createElement('div')
  panel.className = 'rescue'
  root.replaceChildren(panel)
  panel.innerHTML = `
    <div class="rs-inner">
      <div class="rs-bar">
        <div><span class="rs-label">Simulation · local fixture</span><h2>Starling <span>/ web release</span></h2></div>
        <div class="rs-state" role="status"></div>
        <button data-op="break"></button>
      </div>
      <div class="rs-grid">
        <section class="rs-board">
          <div class="rs-head"><b>Dependencies</b><span class="rs-count"></span></div>
          <div class="rs-map">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${nodes.map(paths).join('')}</svg>
            ${nodes.map(n=>`<button class="rs-node" data-node="${n.id}" data-target="rs-${n.id}" style="left:${n.x}%;top:${n.y}%">
              ${icon(n.id)}<b>${n.label}</b><small></small></button>`).join('')}
          </div>
          <div class="rs-inspect"><span>↳</span> <code></code></div>
        </section>
        <section class="rs-log">
          <div class="rs-head"><b>Build log</b><button data-op="trace">↻ Replay trace</button></div>
          ${nodes.map(({id},i)=>`<button data-log="${id}" data-target="rs-row-${id}"><span>0${i+1}</span><b></b><code></code></button>`).join('')}
        </section>
        <section class="rs-patch">
          <div class="rs-stage" aria-hidden="true"><div class="rs-stars"></div><div class="rs-moon"></div><div class="rs-ship"></div><span>Flight preview</span></div>
          <div class="rs-detail">
            <h3 data-target="rs-cause"></h3>
            <p></p>
            <div class="rs-choices" role="group" aria-label="Repair strategy">
              <button data-fix="link">Update reference</button>
              <button data-fix="key">Restore name</button>
            </div>
            <div class="rs-diff" data-target="rs-diff">
              <div class="rs-path"></div><code class="rs-minus"></code><code class="rs-plus"></code>
            </div>
            <button class="rs-apply" data-op="apply" data-target="rs-apply"></button>
            <div class="rs-check" data-target="rs-check"></div>
            <div class="rs-download"><button data-op="fixture">↓ Original JSON</button><button data-op="patch">↓ Download patch</button></div>
          </div>
        </section>
      </div>
    </div>`
  const get = selector => panel.querySelector(selector)
  const set = (selector,value) => { get(selector).textContent = value }
  const node = id => get('[data-node="'+id+'"]')
  const row = id => get('[data-log="'+id+'"]')
  let data = analyze('ship','link',false), selected = data.fault, revision = 0
  const events = new AbortController()
  function inspect(id) {
    selected = id
    for (const n of nodes) {
      node(n.id).setAttribute('aria-pressed',String(n.id === id))
      row(n.id).setAttribute('aria-pressed',String(n.id === id))
    }
    for (const path of panel.querySelectorAll('[data-from]')) {
      const {from,to} = path.dataset
      path.dataset.state = data.results[from].state
      path.classList.toggle('rs-lit',from === id || to === id)
    }
    set('.rs-inspect code',data.results[id].detail)
  }
  function render() {
    const {results, applied, original, file, fault, other, fix, passed, failed, blocked} = data
    const stale = original.bindings[fault]
    const current = Object.keys(original.sprites).find(k => original.sprites[k].role === fault)
    panel.dataset.ready = String(results.release.state === 'pass')
    set('.rs-state',failed ? failed+' failed · '+blocked+' blocked' : '✓ Release passed')
    set('.rs-count',passed+' / '+nodes.length+' passed')
    set('[data-op=break]',applied ? 'Break '+other+' link' : 'Try '+other+' fault')
    for (const {id} of nodes) {
      const {state, detail} = results[id]
      node(id).dataset.state = row(id).dataset.state = state
      node(id).querySelector('small').textContent = status[state]
      row(id).querySelector('b').textContent = status[state]
      row(id).querySelector('code').textContent = detail
    }
    inspect(selected)
    get('.rs-moon').innerHTML = sprite(file.sprites[file.bindings.sky])
    get('.rs-ship').innerHTML = sprite(file.sprites[file.bindings.ship])
    set('.rs-detail h3',applied ? 'Sprite resolved' : 'Missing '+fault+' sprite')
    set('.rs-detail p',applied
      ? 'The '+fault+' now loads “'+file.bindings[fault]+'”. Both scenes passed.'
      : 'The '+fault+' still points to “'+stale+'”. Its sprite was renamed to “'+current+'”.')
    for (const button of panel.querySelectorAll('[data-fix]')) {
      button.setAttribute('aria-pressed',String(button.dataset.fix === fix))
      button.disabled = applied
    }
    set('.rs-path','starling.json · L'+data.line+' · '+(applied ? 'Applied' : 'Preview'))
    set('.rs-minus','−  '+data.minus.trim())
    set('.rs-plus','+  '+data.plus.trim())
    set('.rs-apply',applied ? '↶ Undo repair' : 'Apply patch & rebuild →')
    get('[data-op=patch]').disabled = !applied || failed > 0 || !data.rejected
    set('.rs-check',data.rejected ? '✓ Test passed · “'+file.bindings[other]+'” rejected as '+fault : 'Wrong-sprite test failed')
  }

  async function play(rev) {
    const {fault,applied,results,plus,passed} = data
    const cue = (actor,verb,to,detail,extra={}) => host.cue({
      actor,verb,to:'rs-'+to,detail,ms:host.reducedMotion ? 0 : 1000,...extra
    })
    if (applied) {
      if (!await cue('gpt','type','diff','Applied one-line repair.',{value:plus.trim()}) || rev !== revision) return
      if (!await cue('qwen','fan','release','Checked all dependencies.',{targets:nodes.map(n=>'rs-'+n.id)}) || rev !== revision) return
      await cue('qwen','check','check',passed+' checks passed. The wrong sprite still blocks release.')
    } else {
      inspect('release')
      const first = await Promise.all([
        cue('claude','mark','row-'+fault,results[fault].detail),
        cue('qwen','point','release',results.release.detail)
      ])
      if (!first.every(Boolean) || rev !== revision) return
      inspect('flight')
      if (!await cue('claude','carry','flight',results.flight.detail,{from:'rs-release',value:'Flight blocked'}) || rev !== revision) return
      inspect(fault)
      if (!await cue('claude','carry',fault,results[fault].detail,{from:'rs-flight',value:data.file.bindings[fault]}) || rev !== revision) return
      if (!await cue('gpt','type','diff','Proposed a one-line repair.',{value:plus.trim()}) || rev !== revision) return
      await cue('qwen','point','apply','Waiting for your repair choice.')
    }
  }
  panel.addEventListener('click',e=>{
    const button = e.target.closest('button')
    if (!button || button.disabled) return
    const {op,fix,node,log} = button.dataset
    if (op === 'fixture') return download('starling.json',serialize(data.original))
    if (op === 'patch') return download('starling-'+data.fault+'.patch',data.patch)
    host.revise()
    revision++
    if (node || log) return inspect(node || log)
    if (op === 'break') data = analyze(data.other,'link',false)
    if (op === 'apply') data = analyze(data.fault,data.fix,!data.applied)
    if (fix && fix !== data.fix) data = analyze(data.fault,fix,false)
    selected = data.applied ? 'release' : data.fault
    render()
    play(revision)
  },{signal:events.signal})
  function destroy() {
    revision++
    events.abort()
    sheet.remove()
    panel.remove()
  }
  host.signal.addEventListener('abort',destroy,{once:true})
  render()
  return {
    start:()=>play(revision),
    snapshot:()=>structuredClone({...data,selected}),
    destroy
  }
}
