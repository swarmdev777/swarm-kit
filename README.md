<h1 align="center">swarm-kit</h1>

<p align="center">Run small tasks together. Show each one at work.</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#demos">Demos</a> ·
  <a href="docs/README.md">Documentation</a> ·
  <a href="docs/guides/recipes.md">Recipes</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

<p align="center"><a href="docs/media/demo.mp4"><img src="docs/media/demo.gif" alt="Named cursors search generated telemetry for a bad release, sort an inbox and match payments. Then the same scheduler runs in a terminal" width="820"></a></p>

<p align="center"><a href="docs/media/demo.mp4"><b>▶ Watch the one minute tour</b></a></p>

swarm-kit is a set of small JavaScript modules for pages where several things happen at once. A scheduler runs your tasks in the right order. Named cursors show what each task is really doing: they work on their target while it runs, carry the actual result to where it belongs, and show a red cross when it fails.

- **One graph, many hands.** Dependencies, limits, cancelling, and reuse of what did not change.
- **Bring your own work.** A task is a function: a fetch, a worker, [a model call](docs/guides/models.md).
- **Plans as data.** Let a file or a model write the steps. They can only use tools you registered.
- **Everything around it.** Queue, retry, rate limit, crawler, search, stream rules, record and replay.
- **Small.** No dependencies and no build step. Most modules also run in Node.

## Quick start

```sh
npm start    # Python 3, then open http://127.0.0.1:8898
```

```html
<main id="desk">
  <p data-target="log">Build log</p>
  <p data-target="answer">Answer</p>
</main>
<script type="module">
import {createCrew} from './src/index.js'

const crew = createCrew('#desk', [
  {id:'read', actor:'Pim', at:'log', to:'answer', say:lines => lines.length + ' lines',
    run:async ({input, signal}) => (await (await fetch(input, {signal})).text()).split('\n')},
  {id:'errors', actor:'Odile', needs:['read'], at:'answer', verb:'check',
    run:({deps}) => deps.read.filter(line => line.includes('ERROR')).length}
])

const {status, values} = await crew.run({read:'/build.log'})
if (status === 'done') console.log(values.errors, 'errors')
</script>
```

Change an input and call `run` again: the old pass is cancelled, and unchanged tasks keep their results. The same tasks run without a page:

```console
$ node bin/swarm-kit.mjs run examples/cli/release.mjs
...
source     █████████████████                                 270 ms
tests      ████████████████████████████████████████          623 ms
docs       ████████████                                      183 ms
changelog             █████████                              142 ms
bundle                      ██████████████████████           341 ms
notes                           ██████████                   161 ms
release                                            ████████  120 ms

done in 745 ms, 1840 ms of work, up to 3 at once
longest chain: tests > release
```

## Demos

All of them work offline on invented data, and none calls a model. [What is real and what is staged](docs/examples.md) in each one is written down.

### [Incident](examples/incident/index.html)

![Seven services slow down. Cursors find the first one, the release before it and the new error](docs/media/incident.gif)

Four checks work through thirty minutes of generated telemetry and name the release to roll back.

### [Inbox](examples/inbox/index.html)

![Three cursors carry messages from the inbox to four teams](docs/media/inbox.gif)

Three readers share one queue. Urgent mail goes first, copies are recognised.

### [Ledger](examples/ledger/index.html)

![Payments are carried to the invoices they belong to](docs/media/ledger.gif)

Payments find their invoices. Change an amount and the books are matched again.

### [Review](examples/review/index.html)

![Cursors walk through a failing test, the line that causes it and the fix](docs/media/review.gif)

A binary search that breaks on equal timestamps. Find a failing input and download a script that reproduces it.

### More

| [Timeline](examples/timeline/index.html) | [Site audit](examples/audit/index.html) |
| --- | --- |
| ![Bars of eleven steps with the longest chain outlined](docs/media/timeline.gif) | ![Pages of a site appear level by level, then a list of faults](docs/media/audit.gif) |
| What held the run up? | A crawl that ends in a report. |

| [Signals](examples/signals/index.html) | [Build graph](examples/graph/index.html) |
| --- | --- |
| ![Eight price cards and a list of findings](docs/media/signals.png) | ![Six connected boxes, one failed and two blocked](docs/media/graph.png) |
| Rules over a generated market. | Edit one file, rerun only what depends on it. |

| [Studio](examples/studio/index.html) | [Rescue](examples/rescue/index.html) |
| --- | --- |
| ![A landing page made from a short brief](docs/media/studio.png) | ![A dependency map with a broken sprite and its patch](docs/media/rescue.png) |
| A brief becomes a page with a calendar file. | Find the broken link and export the patch. |

And [Page check](examples/check/index.html), [Race](examples/race/index.html), [Verbs](examples/verbs/index.html) and [Starter](examples/starter/index.html).

<details><summary>On a phone</summary><img src="docs/media/phone.png" width="260" alt="The inbox on a narrow screen"></details>

## How it fits together

```mermaid
graph LR
  plan[Plan as data] --> tasks[Tasks]
  tasks --> workflow[Workflow]
  workflow --> crew[Crew]
  crew --> cursors[Cursors on the page]
  workflow --> trace[Trace]
  workflow --> cli[Command line]
  crew --> tape[Tape]
```

| Module | What it does | Node |
| --- | --- | --- |
| [Workflow](docs/api/workflow.md) | Dependencies, limits, cancelling, reuse | ✓ |
| [Crew](docs/api/crew.md) | A workflow with a cursor for each task | |
| [Stage](docs/api/stage.md) | Cursors directed by a script | |
| [Queue](docs/api/queue.md) | Jobs that arrive over time, with priorities | ✓ |
| [Plan](docs/api/plan.md) | Checked steps from a file, a form or a model | ✓ |
| [Trace](docs/api/trace.md) | Spans, longest chain, text and Mermaid output | ✓ |
| [Limits](docs/api/limits.md) | Retry, timeout, rate limit | ✓ |
| [Bus](docs/api/bus.md) | Messages by topic | ✓ |
| [Crawler](docs/api/crawler.md) | Budgets, limits per host, robots.txt rules | ✓ |
| [Memory](docs/api/memory.md) | Full-text search with BM25 | ✓ |
| [Screen](docs/api/screen.md) | Rules over many live streams | ✓ |
| [Tape](docs/api/tape.md) | Record a run and play it back | ✓ |

The [design notes](docs/design/README.md) explain the choices behind it.

## Accessibility

Cursors are decoration. They are hidden from screen readers and let clicks through. With reduced motion or in a hidden tab nothing is drawn and nothing waits. [More](docs/guides/accessibility.md)

## Development

```sh
npm install            # only TypeScript, to check the types
npm test               # unit tests, no browser
npm run test:types
npm run test:browser   # needs an installed Chrome
npm run bench
npm run video          # records the tour again, needs ffmpeg
```

The version is below 1.0, so names may still change. See [how to contribute](CONTRIBUTING.md) and [security](SECURITY.md).

## Credits

Named cursors that build a page together are an idea we first saw in [Swarm by Joel Califa](https://califa.github.io/swarm-site/). The code here is our own.

[MIT](LICENSE)
