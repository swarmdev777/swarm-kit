# Performance

Run `npm run bench` for numbers from your own machine. These come from one laptop (Node 20, see the script for the workload). They show the order of size and are not a promise.

| Workload | Median |
| --- | --- |
| Workflow, 200 tasks with one dependency each | 10 ms per run |
| Memory, index 2,000 pages of 200 words | 165 ms per run |
| Memory, search three words in 2,000 pages | 0.72 ms per query |
| Screen, 20,000 events on 50 streams, 1 minute window | 8.2 µs per event |
| Queue, 5,000 jobs with priorities | 6.6 µs per job |
| Bus, 20,000 messages to 50 listeners | 8.4 µs per message |

## What costs time in the browser

- **Cursors:** one canvas, up to twice the pixel density, only while something moves. Large layers cost more than many cursors.
- **Targets** use the element bounds at draw time. The overlay skips label placement and nested clipping calculations.

## Advice

- Put calculations over about 50 ms into a worker. The scheduler is concurrent, but the thread is shared.
- Batch very fast streams before you call `push` on a [screen](../api/screen.md). It measures the whole window on every event.
- Use [pace 0](../concepts.md) when the work is already slow.
