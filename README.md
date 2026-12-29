<p align="center">
  <a href="https://swarmit.click/"><img src="docs/media/swarm-kit.jpg" alt="swarm-kit by Swarm It" width="100%"></a>
</p>

<h1 align="center">swarm-kit</h1>

<p align="center"><strong>Run tasks in parallel. Watch the results move across your page.</strong></p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#demos">14 examples</a> ·
  <a href="docs/README.md">Docs</a> ·
  <a href="docs/guides/recipes.md">Recipes</a> ·
  <a href="https://swarmit.click/">Swarm It ↗</a>
</p>

Give each JavaScript function a name, a target on the page and the tasks it depends on.
The scheduler runs independent work together. Each cursor carries a result to its next target
or marks the step that failed.

**Version 0.5** uses a small canvas overlay with one pointer per actor. The example crawler
reads one page at a time. The scheduler can still run independent tasks concurrently.

<p align="center"><a href="docs/media/demo.mp4"><img src="docs/media/demo.gif" alt="Cursors trace a release incident, route messages and reconcile a ledger before the scheduler runs in a terminal." width="820"></a></p>

<p align="center"><a href="docs/media/demo.mp4">Watch the one-minute tour</a></p>

<p align="center"><em>The tour, screenshots and GIFs show the 0.4 renderer. The current kit uses the simpler 0.5 overlay.</em></p>

<p align="center"><a href="#quick-start">Run the current examples</a></p>

- Cancel a run, change an input and reuse results from unaffected tasks.
- Set concurrency limits and retries, then see the longest chain in a [trace](docs/api/trace.md).
- Run the scheduler in Node or add cursors to an existing page. No runtime dependencies or build step.
- Connect your own [model adapter](docs/guides/models.md) if you want one. The included examples run offline.

**Hosted demos** · [Research desk](https://swarmit.click/?job=crawl) · [Pulse](https://swarmit.click/?job=pulse&swarm=1) · [Code review](https://swarmit.click/?job=review&tour=1)

The hosted site uses a separate renderer, simulated agents, a shared research service and a live market feed.
This repository contains the standalone toolkit and examples using local data.

## Quick start

With Node 20+ and Python 3 installed, run

```sh
git clone https://github.com/swarmdev777/swarm-kit.git
cd swarm-kit
npm start
```

Open the [gallery](http://127.0.0.1:8898/) or the [starter](http://127.0.0.1:8898/examples/starter/).
Two tasks count and add the orders independently. A third waits for both and displays **14.4**.

To try it on your own page, save the following as `try.html` beside `index.html` and
open [the result](http://127.0.0.1:8898/try.html).

```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Order average · swarm-kit</title>
<link rel="icon" href="data:,">
<main id="desk">
  <p data-target="orders">Orders: 12, 7, 30, 4, 19</p>
  <p data-target="summary">Count and total</p>
  <output data-target="average">Calculating…</output>
</main>
<script type="module">
import {createCrew} from './src/index.js'

const crew = createCrew('#desk', [
  {id: 'count', actor: 'Pim', at: 'orders', to: 'summary',
    run: ({input}) => input.length},
  {id: 'total', actor: 'Odile', at: 'orders', to: 'summary',
    run: ({input}) => input.reduce((a, b) => a + b, 0)},
  {id: 'average', actor: 'Bruno', needs: ['count', 'total'],
    at: 'summary', to: 'average', run: ({deps}) => deps.total / deps.count}
])

const orders = [12, 7, 30, 4, 19]
const {values} = await crew.run({count: orders, total: orders})
document.querySelector('output').textContent = 'Average: ' + values.average
</script>
</html>
```

Change an input and call `run` again to cancel the previous pass and reuse unchanged results.
You can also run a workflow from the terminal.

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

Each example uses generated or local inputs. [See what each example computes](docs/examples.md).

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
| [Crawler](docs/api/crawler.md) | Sequential reads, page budgets, robots.txt helper | ✓ |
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
