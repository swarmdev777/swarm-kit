// Compiled, never run. It fails when the types and the documented calls drift apart.
import { createCrew, createWorkflow, createCrawler, createMemory, createScreen, createStage, createTape, playTape, createQueue, createBus, retry, rateLimit, compilePlan, toMermaid, criticalPath, parsePage, type CrewResult } from 'swarm-kit'

const crew = createCrew('#desk', [{ id: 'a', at: 'x', to: 'y', verb: 'check', say: (v: number) => v + ' B', run: ({ input }) => input }], { pace: 0, cast: { Pim: '#ff7348' } })
const result: CrewResult = await crew.run({ a: 1 }, { force: true })
const time: number = result.work.a
crew.pace = time > 1 ? 0 : 1
// @ts-expect-error a verb must exist
createCrew('#desk', [{ id: 'a', verb: 'dance', run() {} }])
// @ts-expect-error a task needs a run function
createWorkflow([{ id: 'a' }])

const crawler = createCrawler({ load: async url => parsePage('<p>', url), onEvent(e) { if (e.type === 'read') e.page.blocks.length } })
// @ts-expect-error the public reader visits pages in sequence
createCrawler({load: async () => ({}), concurrency: 8})
const { pages } = await crawler.run('https://a.test')
const memory = createMemory([...pages.values()].map(p => ({ id: p.url, title: p.title, text: p.text })))
memory.search('x', { limit: 3 })[0].excerpt.trim()
const queue = createQueue({ work: async (n: number, { signal }) => signal.aborted ? 0 : n * 2 })
const job = queue.add(2, { priority: 1 }); const doubled: number = await job; job.cancel(); doubled.toFixed()
createBus().subscribe('a.*', m => m.topic.length, { replay: 2 })()
await retry(async n => n, { times: 2 }); await rateLimit({ every: 10 }).take()
const tasks = compilePlan({ steps: [{ id: 'a', tool: 'x' }] }, { x: { run: args => args } }); toMermaid(tasks); criticalPath(tasks, result.events)[0]?.end
const screen = createScreen({ rules: [{ id: 'r', when: s => s.share > .5 }] })
screen.push({ key: 'a', t: 1 }).map(a => a.note.length)
const tape = createTape(); tape.record({ n: 1 }); await playTape(tape, () => {}, { speed: 2 })
const stage = createStage(document.body, document.createElement('div')); await stage.sequence([{ actor: 'a', to: 'b' }, [{ actor: 'c', verb: 'fan', targets: ['d'] }]])
