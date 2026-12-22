# Architecture

The kit is a set of small modules. Most are plain JavaScript that runs in Node as well, which is why most tests need no browser.

## Layers

| Layer | Modules | Needs |
| --- | --- | --- |
| Logic | workflow, queue, plan, trace, bus, limits, crawl, memory, screen, tape | nothing |
| Joining | crew | a stage object with `play`, `clear` and `still` |
| Drawing | cursors, stage | a 2D canvas |
| Command line | bin/swarm-kit | Node |

A lower layer never imports a higher one. Logic modules do not import each other either, so you can copy a single file. `crew.js` does not know about the DOM: it receives an object that can play a cue. The tests pass a fake one, and you could pass your own renderer.

## One run, step by step

1. `run` checks the inputs, ends the previous pass and starts every task that is ready.
2. For each `running` event the crew starts a loop that plays the task's verb on its target.
3. The task finishes. If it was quicker than the pace, the crew waits for the rest of that time.
4. The cursor carries the value from `at` to `to`. Only then do dependent tasks start. At pace 0 they start at once.
5. The scheduler reports `done`, and your `onEvent` receives the value.

When something is cancelled, one abort signal ends all of it: the tasks, the waiting and the drawing. See the [workflow](api/workflow.md) for the rules and the [crew](api/crew.md) for the options.

## Which one runs my work?

| You have | Use |
| --- | --- |
| A fixed set of tasks that depend on each other | [Workflow](api/workflow.md), or [crew](api/crew.md) with cursors |
| Items that keep arriving, all handled the same way | [Queue](api/queue.md) |
| Steps that somebody else writes | [Plan](api/plan.md), then either of the above |
| Movement without work | [Stage](api/stage.md) |

## Events are the common language

Workflow, crew, queue, crawler and screen all report plain objects. A [tape](api/tape.md) can record any of them, a [bus](api/bus.md) can pass them on, and [trace](api/trace.md) reads those of a workflow. Nothing in the kit listens to anything unless you connect it.

## Drawing rules

- One canvas per stage, one animation frame loop, and no loop at all when nothing moves.
- Cursors are drawings. They never dispatch clicks, focus a field or move the real pointer.
- Each active pointer reads its own target bounds on each frame. Carry cues interpolate in a straight line.

[Performance](guides/performance.md) has measured numbers, and the [design notes](design/README.md) say why things are this way.
