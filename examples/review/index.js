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
      <ol class="cr-steps" aria-label="Suite result by revision"></ol>
      <button class="cr-tour" title="Reproduce, repair, challenge, repair again">▶ Break and fix it</button>
      <button class="cr-run">↻ Review</button>
    </div>
    <div class="cr-layout">
      <section class="cr-source">
        <div class="cr-section"><b>${basename}</b><button class="cr-base" aria-expanded="false"></button></div>
        <div class="cr-scroll"><div class="cr-code cr-before" hidden></div><div class="cr-code cr-after" data-target="cr-code"></div></div>
        <div class="cr-thread" data-target="cr-note">
          <div class="cr-line"><b>Pim</b><small></small><strong></strong></div>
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
    // A frame can carry a time from just before the start.
    function tick(t){
      const fraction=Math.max(0,Math.min(1,(t-start)/3600))
      seek.value=trace.points[Math.floor(fraction*(trace.points.length-1))].ms
      probe()
      if(fraction<1){frame=requestAnimationFrame(tick);return}
      stopSweep()
      if(mismatch){
        seek.value=mismatch.ms
        probe()
      }
      const detail=mismatch?'Paused at '+mismatch.ms+' ms. Expected frame '+mismatch.expected+', received '+mismatch.actual+'.':'All '+trace.points.length+' seeks agree with the original.'
      host.cue({actor:'Nell',verb:'check',to:'cr-probe',detail})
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
    host.cue({actor:'Nell',verb:'mark',to:'cr-probe',detail:'Reproduced a mismatch at '+failure.ms+' ms.'})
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
  // Counts come from the real suite. A revision shows its score once it has run.
  const scores=new Map()
  function steps(){
    $('.cr-steps').replaceChildren(...patches.map(p=>{
      const item=document.createElement('li'),score=scores.get(p.id)
      item.textContent=score===undefined?'– / 8':score+' / 8'
      item.title=p.label
      item.toggleAttribute('data-now',p===patch)
      item.dataset.pass=String(score===8)
      return item
    }))
  }
  function changedLines(before){
    const old=new Set(lines(before.fn).map(l=>l.trim()))
    lines(patch.fn).forEach((l,i)=>{if(!old.has(l.trim()))$('.cr-after').children[i].classList.add('cr-changed')})
  }
  // Each cue reports whether the visitor has taken over in the meantime.
  async function tour(){
    host.revise();stopSweep()
    const mine=tourId=Symbol()
    const say=cue=>tourId===mine&&!host.signal.aborted?host.cue({ms:1500,...cue}):false
    const use=next=>{const before=patch;patch=next;render(true);if(before!==next)changedLines(before)}
    const failing=()=>trace?.points.find(p=>p.ms>=0&&p.expected!==p.actual)||trace?.points.find(p=>p.expected!==p.actual)
    const score=()=>results.filter(r=>r.pass).length+' / 8'
    use(patches[0])
    let bad=failing()
    if(bad){seek.value=bad.ms;probe()}
    if(!await say({actor:'Nell',verb:'check',to:'cr-probe',value:'Reproduce',detail:bad?'At '+bad.ms+' ms the original shows frame '+bad.expected+', this revision shows '+bad.actual+'.':'No mismatch for these timestamps. The suite still has '+score()+'.'}))return
    select(results.findIndex(r=>r.name==='Before first frame'))
    if(!await say({actor:'Odile',verb:'mark',to:'cr-line-'+results[index].line,value:'Bounds',detail:'Math.max hides the empty state. Remove it.'}))return
    use(patches[1])
    if(!await say({actor:'Odile',verb:'mark',to:'cr-total',value:score(),detail:'Bounds fixed. '+score()+' pass.'}))return
    select(results.findIndex(r=>r.name==='Same timestamp'))
    bad=failing()
    if(bad){seek.value=bad.ms;probe()}
    if(!await say({actor:'Bruno',verb:'carry',from:'cr-case-'+index,to:'cr-note',value:'80, 80',detail:'Bounds fixed, duplicate timestamps still fail. Expected frame 3, received 2.'}))return
    use(patches[2])
    if(!await say({actor:'Odile',verb:'mark',to:'cr-line-'+results[2].line,value:'Advance on ties',detail:'Move past equal times, then step back once.'}))return
    await say({actor:'Pim',verb:'check',to:'cr-total',value:score(),detail:score()+' pass. '+trace?.points.filter(p=>p.expected!==p.actual).length+' mismatches across 225 seeks.'})
  }
  let tourId=null
  function render(quiet=false){
    results=review(patch.id)
    scores.set(patch.id,results.filter(r=>r.pass).length)
    steps()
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
        host.cue({actor:'Bruno',verb:'carry',from:b.dataset.target,to:'cr-line-'+r.line,value:r.name,detail:r.input+' → '+r.actual+', expected '+r.expected})
      }
      return b
    }))
    select(Math.max(0,results.findIndex(r=>!r.pass)))
    measure()
    if(quiet)return
    if(!host.reducedMotion&&!seek.disabled)play()
    const focus=results[index]
    host.sequence([
      [{actor:'Pim',verb:'mark',to:'cr-line-'+focus.line,detail:'Reviewed '+basename+' L'+focus.line},
       {actor:'Odile',verb:'fan',to:'cr-total',targets:results.map((_,i)=>'cr-case-'+i),detail:count.textContent},
       {actor:'Nell',verb:'check',to:'cr-probe',detail:$('.cr-count').textContent}],
      {actor:'Bruno',verb:'carry',from:'cr-case-'+index,to:'cr-note',value:focus.name,detail:focus.detail},
      {actor:'Pim',verb:'check',to:'cr-note',detail:failed.length?failed.length+' changes to check.':'Regression suite passed.'}
    ])
  }
  // Any pointer or key input ends the guided pass and keeps the current revision.
  for(const type of ['pointerdown','keydown'])el.addEventListener(type,()=>{if(tourId){tourId=null;host.revise()}},{capture:true,signal:host.signal})
  $('.cr-tour').onclick=tour
  for(const item of patches){
    const b=document.createElement('button')
    b.dataset.id=item.id;b.textContent=item.label
    b.onclick=()=>{host.revise();patch=item;render()}
    $('.cr-patches').append(b)
  }
  $('.cr-run').onclick=()=>{host.revise();render()}
  $('[data-target=cr-export]').onclick=()=>save(patch,trace.times)
  return {start:()=>new URLSearchParams(location.search).get('tour')==='1'&&!host.reducedMotion?tour():render(),snapshot:()=>({revision:patch.id,results}),destroy:()=>{stopSweep();el.remove()}}
}
