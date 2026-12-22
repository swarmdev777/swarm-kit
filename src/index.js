import {connect} from './crew.js'
import {createCursors} from './cursors.js'
export {createCursors} from './cursors.js'
export {createStage, validateSteps} from './stage.js'
export {createWorkflow} from './workflow.js'
export {createCrawler, canonical, parseRobots, parsePage} from './crawl.js'
export {createMemory} from './memory.js'
export {createScreen} from './screen.js'
export {createTape, playTape} from './tape.js'
export {createQueue} from './queue.js'
export {createBus} from './bus.js'
export {retry, timeout, rateLimit, pause} from './limits.js'
export {compilePlan, checkPlan} from './plan.js'
export {spans, criticalPath, measure, toText, toMermaid} from './trace.js'

// Tasks with a cursor each. `connect` in crew.js holds the logic, this adds the DOM.
export function createCrew(root, tasks, {cast, reducedMotion, ...options}={}) {
  const el = typeof root === 'string' ? document.querySelector(root) : root
  if (!el) throw new Error('No element for '+root)
  const layer = document.createElement('div')
  Object.assign(layer.style,{position:'absolute',inset:'0',zIndex:'10'})
  const prior = el.style.position
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative'
  el.append(layer)
  const undo = () => { layer.remove(); el.style.position = prior }
  const cursors = createCursors(layer,{root:el,cast,reducedMotion})
  try {
    return connect(tasks,{...cursors,destroy(){ cursors.destroy(); undo() }},options)
  } catch (error) {
    cursors.destroy(); undo()
    throw error
  }
}
