// The frame around the four scripted examples: one stage, one line of status.
import {createStage} from '../src/stage.js'

export function open(mount) {
  const root = document.querySelector('#job'), status = document.querySelector('nav output')
  const stage = createStage(root,document.querySelector('#tips'),{
    onEvent:({actor,detail}) => { if (detail) status.textContent = actor+' · '+detail }
  })
  const job = mount(root,stage)
  job.start()
  return {stage,job}
}
