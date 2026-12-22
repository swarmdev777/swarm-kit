# Questions

## Does it run AI agents?

It runs functions. If your function calls a model, it runs an agent. See [connect a model](guides/models.md). None of the examples calls one.

## Are the cursors real pointers?

No. They are drawings. They cannot click, type or read anything.

## Can I use it only for the scheduler?

Yes. Import `swarm-kit/workflow`, or use the [command line](api/cli.md). It is one file without imports and runs in Node.

## Does it work with a framework?

It needs an element and `data-target` attributes. Create the crew after the element exists and call `destroy` when it goes away. Targets may be rendered again at any time.

## Why is my result reused?

Its input did not change by `Object.is`. See [reuse](concepts.md).

## How many tasks can a graph have?

Hundreds are fine. Each finished task walks the list once, so tens of thousands would be slow. The [performance](guides/performance.md) page has numbers.

## Is it stable?

No. The version is below 1.0 and names may still change. The changelog lists every change.
