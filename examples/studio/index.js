import {initial, limits, normalize, pageCSS, render, vibes} from './model.mjs'

const stylesheet = new URL('style.css', import.meta.url).href
const labels = {dawn:'Dawn', night:'Night', ink:'Ink'}

export function mount(root, host) {
  if (!document.querySelector('link[data-launch-studio]')) {
    const link = document.createElement('link')
    link.dataset.launchStudio = ''
    link.rel = 'stylesheet'
    link.href = stylesheet
    document.head.append(link)
  }
  const life = new AbortController()
  const options = {signal:life.signal}
  let state = initial(), vibe = state.vibe, result = render(state)
  let revision = 0, timer, ready = false, valid = true

  root.innerHTML = `<style>${pageCSS}</style>
    <div class="ls-studio">
      <div class="ls-layout">
        <div class="ls-top">
          <span class="ls-status" role="status">Building preview</span>
          <button type="button" data-target="studio-export">Export HTML ↓</button>
        </div>
        <form class="ls-brief" autocomplete="off">
          <div class="ls-tools">
            <strong>Launch brief</strong>
            <button type="button" class="ls-toggle" aria-expanded="false" aria-controls="studio-fields">Edit brief</button>
          </div>
          <div class="ls-fields" id="studio-fields">
            <label>Describe your launch<textarea class="ls-ask" rows="2" maxlength="200" placeholder="Launch Nightshift — a dark dashboard for game servers"></textarea></label>
            <button type="button" class="ls-apply">Fill brief from prompt</button>
            <label>Startup name<input id="studio-name" name="name" data-target="studio-name" maxlength="${limits.name}" required></label>
            <label>Headline<input id="studio-headline" name="headline" data-target="studio-headline" maxlength="${limits.headline}" required></label>
            <label>Pitch &amp; audience<textarea id="studio-pitch" name="pitch" data-target="studio-pitch" maxlength="${limits.pitch}" rows="4" required></textarea></label>
            <label>Launch date<input id="studio-date" name="date" data-target="studio-date" type="date" min="1000-01-01" max="9999-12-31" required></label>
          </div>
          <div class="ls-directions" role="group" aria-label="Visual style" data-target="studio-vibes">
            ${vibes.map(v=>`<button type="button" data-vibe="${v}" aria-pressed="${v===vibe}"><i></i>${labels[v]}</button>`).join('')}
          </div>
          <p>Local template · Use “Name — description” to fill the brief. Edit any field before export.</p>
        </form>
        <div class="ls-stage">
          <div class="ls-preview">${result.html}</div>
        </div>
      </div>
    </div>`
  const $ = selector => root.querySelector(selector)
  const form = $('.ls-brief'), preview = $('.ls-preview'), status = $('.ls-status')
  const download = $('[data-target="studio-export"]')
  const fields = ['name','headline','pitch','date']
  for (const field of fields) form.elements.namedItem(field).value = state[field]

  function indicate(message) {
    status.textContent = message
    status.dataset.state = !valid ? 'error' : ready ? 'done' : 'working'
  }

  // Rendering is synchronous. The cursors reveal the first build in passes.
  // Every subsequent edit gets its finished page immediately.
  async function build(id, first = false) {
    if (life.signal.aborted || id !== revision) return
    const check = () => !life.signal.aborted && id === revision
    const cue = (actor, verb, to, detail, ms, from, value) =>
      host.cue({actor,verb,to:'studio-'+to,detail,ms,from:from && 'studio-'+from,value})
    if (first && !host.reducedMotion) preview.dataset.stage = 'sketch'
    indicate('Setting type & colour')
    if (!(await Promise.all([
      cue('claude','type','title','Set the headline to fit its length.',990),
      cue('gpt','mark','logo','Drew a sun mark from the startup name.',780),
      cue('kimi','fan','art','Mapped the ridges and shoreline.',1250)
    ])).every(Boolean) || !check()) return

    if (first && !host.reducedMotion) preview.dataset.stage = 'finish'
    indicate('Adding the launch date')
    if (!(await Promise.all([
      cue('claude','type','copy','Set the pitch below the headline.',950),
      cue('gpt','carry','cta','Built the all-day calendar reminder.',1330,'launch',state.date),
      cue('kimi','mark','art','Applied the '+labels[vibe]+' palette.',1090)
    ])).every(Boolean) || !check()) return

    delete preview.dataset.stage
    indicate('Packing offline HTML')
    if (!await cue('qwen','check','export','Packaged the page and calendar in one HTML file.',850) || !check()) return
    ready = true
    indicate('Ready offline')
  }

  function update(delay) {
    host.revise()
    const id = ++revision
    clearTimeout(timer)
    delete preview.dataset.stage
    ready = false
    try {
      state = normalize({...Object.fromEntries(new FormData(form)),vibe})
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
      valid = false
      preview.inert = true
      download.disabled = true
      indicate(error.message)
      return
    }
    valid = true
    preview.inert = false
    download.disabled = false
    result = render(state)
    preview.innerHTML = result.html
    indicate('Updating preview')
    timer = setTimeout(()=>build(id), delay)
  }

  form.addEventListener('submit', e=>e.preventDefault(), options)
  const prompt=$('.ls-ask')
  form.addEventListener('input',e=>{if(e.target!==prompt)update(320)},options)
  $('.ls-apply').onclick=()=>{
    const text=prompt.value.trim().replace(/\s+/g,' ')
    if(!text){prompt.focus();return}
    const brief=text.replace(/^(?:(?:build|create|make) (?:a |an )?(?:landing page|site|website) for |launch )/i,'')
    const parts=brief.match(/^(.{1,32}?)(?:\s+[-–—]\s+|[:,]\s*|\s+(?:is |for ))(.+)$/i)
    const product=parts?.[1]||brief.split(' ')[0]
    const pitch=parts?.[2]||brief
    const headline=pitch.split(/[.!?]/)[0].trim()||product
    form.elements.namedItem('name').value=product.slice(0,limits.name)
    form.elements.namedItem('headline').value=(headline[0].toUpperCase()+headline.slice(1)).slice(0,limits.headline)
    form.elements.namedItem('pitch').value=pitch.slice(0,limits.pitch)
    vibe=/dark|night|space|cyber|game/i.test(text)?'night':/print|paper|ink|minimal/i.test(text)?'ink':'dawn'
    for(const b of choices)b.setAttribute('aria-pressed',String(b.dataset.vibe===vibe))
    update(0)
  }
  const toggle = $('.ls-toggle')
  toggle.addEventListener('click', ()=>{
    const open = form.toggleAttribute('data-open')
    toggle.textContent = open ? 'View page' : 'Edit brief'
    toggle.setAttribute('aria-expanded', String(open))
  }, options)
  const choices = form.querySelectorAll('[data-vibe]')
  for (const button of choices) button.addEventListener('click', ()=>{
    if (button.dataset.vibe === vibe) return
    vibe = button.dataset.vibe
    for (const item of choices) item.setAttribute('aria-pressed',String(item === button))
    update(0)
  }, options)
  download.addEventListener('click', ()=>{
    if (!valid) return
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([result.file], {type:'text/html;charset=utf-8'}))
    link.download = 'launch.html'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }, options)
  function destroy() {
    life.abort()
    clearTimeout(timer)
    host.signal.removeEventListener('abort',destroy)
  }
  host.signal.addEventListener('abort',destroy,{once:true})
  return {
    start:()=>build(revision, true),
    snapshot:()=>({id:'studio', simulation:true, ...state, ready, valid}),
    destroy
  }
}
