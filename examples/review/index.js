import {original,patches,review,reviewComment,probe as sweep} from './cases.mjs'

const basename='src/replay/frameAt.js'
const lines=fn=>String(fn).split('\n')

function save(patch,times){
  const program=`// Local replay regression. Run with Node 20 or later.
import assert from 'node:assert/strict'
const original = ${original}
const candidate = ${patch.fn}
const times = ${JSON.stringify(times)}
for (const trace of [times, [], [10], [0, 40, 80, 80, 120]]) {
  for (let t = -12; t <= 212; t++) {
    assert.equal(candidate(trace,t), original(trace,t), JSON.stringify({trace,t}))
  }
}
console.log('900 comparisons passed')
`
  const link=document.createElement('a')
  link.download='seek-'+patch.id+'.mjs'
  link.href=URL.createObjectURL(new Blob([program],{type:'text/javascript'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}

export function mount(root,host) {
  const css=new URL('./style.css',import.meta.url)
  const el=document.createElement('div')
  el.className='cr'
  el.innerHTML=`<link rel="stylesheet" href="${css}">
  <div class="cr-wrap">
    <div class="cr-heading"><div><small>arena / replay-viewer　 ·　 Sample pull request</small>
      <h2>Speed up replay seeking <span>#184</span></h2></div>
      <button data-target="cr-export">Download repro ↓</button>
    </div>
    <div class="cr-toolbar"><div class="cr-patches" role="group" aria-label="Revision"></div>
      <button class="cr-run">↻ Review</button>
    </div>
    <div class="cr-layout">
      <section class="cr-source">
        <div class="cr-section"><b>${basename}</b><button class="cr-base" aria-expanded="false"></button></div>
        <div class="cr-scroll"><div class="cr-code cr-before" hidden></div><div class="cr-code cr-after" data-target="cr-code"></div></div>
        <div class="cr-thread" data-target="cr-note">
          <div class="cr-line"><b>Claude</b><small></small><strong></strong></div>
          <p></p><code></code>
        </div>
      </section>
      <div class="cr-side">
        <section><div class="cr-section"><b>Regression suite</b><output data-target="cr-total"></output></div>
        <div class="cr-tests"></div></section>
        <section class="cr-probe" data-target="cr-probe">
          <div class="cr-section"><b>Seek probe</b><label><input type="checkbox" checked> Duplicate frame</label></div>
          <div class="cr-meter">
            <div class="cr-custom"><input type="text" maxlength="120" aria-label="Frame timestamps in ms" value="0, 40, 80, 80, 120">
              <button title="Jump to a failing timestamp">Find failure</button></div>
            <div class="cr-track"></div>
            <div class="cr-sim"><button class="cr-play">▶ Replay seeks</button><div class="cr-frames"></div></div>
            <input type="range" min="-12" max="212" value="80" aria-label="Seek time in milliseconds">
            <div class="cr-nums"></div><small class="cr-count"></small>
          </div>
        </section>
      </div>
    </div>
  </div>`
  root.replaceChildren(el)
  const $=s=>el.querySelector(s)
  let patch=patches[0],results,trace,index
  function source(block,fn,sign){
    block.replaceChildren(...lines(fn).map((value,i)=>{
      const row=document.createElement('div')
      const label=document.createElement('span')
      label.textContent=String(i+1).padStart(2)+'  '+sign+' '
      row.append(label,value)
      if(sign==='+')row.dataset.target='cr-line-'+(i+1)
      return row
    }))
  }
  source($('.cr-before'),original,'−')
  const base=$('.cr-base')
  const showBase=on=>{
    base.setAttribute('aria-expanded',String(on))
    base.textContent=(on?'Hide':'Show')+' original　−'+lines(original).length+'　+'+lines(patch.fn).length
    $('.cr-before').hidden=!on
  }
  base.onclick=()=>showBase($('.cr-before').hidden)
  const seek=$('input[type=range]'),duplicate=$('input[type=checkbox]')
  let frame,restore
  function stopSweep(){
    cancelAnimationFrame(frame)
    if(restore!==undefined){seek.value=restore;restore=undefined;probe()}
    $('.cr-play').textContent='▶ Replay seeks'
  }
  function play(){
    if(restore!==undefined){stopSweep();return}
    if(seek.disabled)return
    const start=performance.now()
    restore=seek.value
    $('.cr-play').textContent='■ Stop'
    const mismatch=trace.points.find(p=>p.ms>=0&&p.actual!==p.expected)||
      trace.points.find(p=>p.actual!==p.expected)
    function tick(t){
      const fraction=Math.min(1,(t-start)/3600)
      seek.value=trace.points[Math.floor(fraction*(trace.points.length-1))].ms
      probe()
      if(fraction<1){frame=requestAnimationFrame(tick);return}
      stopSweep()
      if(mismatch){
        seek.value=mismatch.ms
        probe()
      }
      const detail=mismatch?'Paused at '+mismatch.ms+' ms. Expected frame '+mismatch.expected+', received '+mismatch.actual+'.':'All '+trace.points.length+' seeks agree with the original.'
      host.cue({actor:'kimi',verb:'check',to:'cr-probe',detail})
    }
    frame=requestAnimationFrame(tick)
  }
  $('.cr-play').onclick=play
  host.signal.addEventListener('abort',stopSweep,{once:true})
  function probe(){
    const p=trace.points[seek.valueAsNumber+12]
    $('.cr-nums').textContent=p.ms+' ms　 Base '+p.expected+'　 PR '+p.actual
    for(const [i,box] of [...$('.cr-frames').children].entries()){
      box.classList.toggle('cr-base-pos',i===p.expected)
      box.classList.toggle('cr-pr-pos',i===p.actual)
    }
    $('.cr-nums').dataset.pass=String(p.expected===p.actual)
  }
  const field=$('.cr-custom input'),jump=$('.cr-custom button')
  function measure(){
    stopSweep()
    $('.cr-frames').replaceChildren()
    try {
      trace=sweep(patch.fn,field.value)
    } catch(error) {
      field.setAttribute('aria-invalid','true')
      $('.cr-play').disabled=duplicate.disabled=true
      $('.cr-count').textContent=error.message
      $('.cr-track').replaceChildren()
      $('.cr-nums').textContent=''
      seek.disabled=jump.disabled=$('[data-target=cr-export]').disabled=true
      return
    }
    $('.cr-play').disabled=false
    for(const [i,time] of trace.times.entries()){
      const box=document.createElement('span')
      box.textContent=i
      box.title='Frame '+i+' at '+time+' ms'
      $('.cr-frames').append(box)
    }
    field.removeAttribute('aria-invalid')
    duplicate.disabled=false
    seek.disabled=$('[data-target=cr-export]').disabled=false
    duplicate.checked=new Set(trace.times).size!==trace.times.length
    let misses=0
    $('.cr-track').replaceChildren(...trace.points.map(p=>{
      const bar=document.createElement('i')
      if(p.actual!==p.expected){bar.className='cr-miss';misses++}
      return bar
    }))
    jump.disabled=!misses
    $('.cr-count').textContent=misses+(misses===1?' mismatch':' mismatches')+' across 225 seeks · −1 means no frame'
    probe()
  }
  seek.oninput=()=>{restore=undefined;stopSweep();probe()}
  field.oninput=()=>{host.revise();measure()}
  jump.onclick=()=>{
    stopSweep()
    const failures=trace.points.filter(p=>p.expected!==p.actual)
    const failure=failures.find(p=>p.ms>seek.valueAsNumber)??failures[0]
    if(!failure)return
    seek.value=failure.ms
    probe()
    host.revise()
    host.cue({actor:'kimi',verb:'mark',to:'cr-probe',detail:'Reproduced a mismatch at '+failure.ms+' ms.'})
  }
  duplicate.onchange=()=>{
    host.revise()
    const values=[...new Set(trace.times)]
    if(duplicate.checked){
      if(values.length>=24){duplicate.checked=false;$('.cr-count').textContent='Remove one timestamp to make room for a duplicate.';return}
      const mid=Math.floor((values.length+1)/2)
      values.splice(mid,0,values[Math.min(mid,values.length-1)])
    }
    field.value=values.join(', ')
    measure()
  }
  function select(i){
    index=i
    const result=results[i]
    for(const [j,row] of [...$('.cr-tests').children].entries())
      row.setAttribute('aria-pressed',String(i===j))
    for(const [n,line] of [...$('.cr-after').children].entries())
      line.classList.toggle('cr-active',n+1===result.line)
    const note=$('.cr-thread')
    note.dataset.pass=String(result.pass)
    note.querySelector('small').textContent=basename+' · L'+result.line
    note.querySelector('strong').textContent=result.pass?'Passed':'Changes requested'
    note.querySelector('p').textContent=!result.pass&&result.name==='Same timestamp'?reviewComment:result.detail
    note.querySelector('code').textContent=result.input+' → '+result.actual+'　 expected '+result.expected
  }
  function render(){
    results=review(patch.id)
    const failed=results.filter(r=>!r.pass)
    el.dataset.pass=String(!failed.length)
    const count=$('[data-target=cr-total]')
    count.textContent=results.length-failed.length+' / '+results.length+' passing'
    for(const b of $('.cr-patches').children)b.setAttribute('aria-pressed',String(b.dataset.id===patch.id))
    source($('.cr-after'),patch.fn,'+')
    showBase(!$('.cr-before').hidden)
    $('.cr-tests').replaceChildren(...results.map((r,i)=>{
      const b=document.createElement('button')
      b.dataset.target='cr-case-'+i
      b.dataset.pass=String(r.pass)
      b.textContent=(r.pass?'✓  ':'×  ')+r.name
      b.onclick=()=>{
        stopSweep();host.revise();select(i)
        host.cue({actor:'qwen',verb:'carry',from:b.dataset.target,to:'cr-line-'+r.line,value:r.name,detail:r.input+' → '+r.actual+', expected '+r.expected})
      }
      return b
    }))
    select(Math.max(0,results.findIndex(r=>!r.pass)))
    measure()
    if(!host.reducedMotion&&!seek.disabled)play()
    const focus=results[index]
    host.sequence([
      [{actor:'claude',verb:'mark',to:'cr-line-'+focus.line,detail:'Reviewed '+basename+' L'+focus.line},
       {actor:'gpt',verb:'fan',to:'cr-total',targets:results.map((_,i)=>'cr-case-'+i),detail:count.textContent},
       {actor:'kimi',verb:'check',to:'cr-probe',detail:$('.cr-count').textContent}],
      {actor:'qwen',verb:'carry',from:'cr-case-'+index,to:'cr-note',value:focus.name,detail:focus.detail},
      {actor:'claude',verb:'check',to:'cr-note',detail:failed.length?failed.length+' changes to check.':'Regression suite passed.'}
    ])
  }
  for(const item of patches){
    const b=document.createElement('button')
    b.dataset.id=item.id;b.textContent=item.label
    b.onclick=()=>{host.revise();patch=item;render()}
    $('.cr-patches').append(b)
  }
  $('.cr-run').onclick=()=>{host.revise();render()}
  $('[data-target=cr-export]').onclick=()=>save(patch,trace.times)
  return {start:render,snapshot:()=>({revision:patch.id,results}),destroy:()=>{stopSweep();el.remove()}}
}
