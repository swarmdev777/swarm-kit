# Trace

Reads the `events` of a [workflow](workflow.md) or [crew](crew.md) result.

```js
const {events} = await flow.run()
console.log(toText(events))
console.log(criticalPath(tasks, events).map(span => span.id))
```

| Function | Returns |
| --- | --- |
| spans(events) | `{id, actor, start, end, status}` for each task, in milliseconds. |
| criticalPath(tasks, events) | The spans that led to the end, first to last. |
| measure(events) | `{elapsed, busy, peak, speedup}`. |
| toText(events, {width}) | A bar for each task, for logs and terminals. |
| toMermaid(tasks, states) | The graph as Mermaid text. |

## Reading the longest chain

It starts at the task that ended last and follows, step by step, the dependency that finished last. If there was room for every task, only a shorter chain makes the run shorter. If tasks had to wait for a free slot or a busy actor, raising `concurrency` or splitting an actor may help more. Compare `peak` with your limit to see which case you have.

## Pace counts

In a crew, spans include the time added by `pace`. Set it to 0 before you measure, or use `work` from the result.

The Timeline [example](../examples.md) draws all this while a run goes on.
