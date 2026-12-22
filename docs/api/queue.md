# Queue

`createQueue({work, concurrency, onEvent})` handles items as they arrive. For a fixed graph of tasks use the [workflow](workflow.md).

```js
const queue = createQueue({concurrency:3, work:async (mail, {signal}) => sort(mail, signal)})
const job = queue.add(mail, {priority:mail.urgent ? 1 : 0})
const team = await job
```

## Methods

| Method | What it does |
| --- | --- |
| add(item, {priority, id}) | Returns a promise for the result, with `cancel()` and `id`. |
| pause(), resume() | Holds new work back. Running jobs go on. |
| clear() | Cancels everything that waits. |
| idle() | Resolves when nothing waits or runs. |
| waiting, running, paused | Current state. |

Higher priorities go first. Equal ones keep their order. A batch added in one go is sorted before the first job starts.

## Failures

The promise of a failed job rejects with its error, and the queue goes on. A cancelled job rejects with an `AbortError`. Handle both, or the runtime reports an unhandled rejection. For a batch, `Promise.allSettled` is the easy way.

The queue does not try again on its own. Put [retry](limits.md) inside `work`:

```js
work:(item, {signal}) => retry(() => send(item, signal), {times:3, signal})
```

## Events

`{id, item, status, waiting, running, value, error}` with the status `waiting`, `running`, `done`, `failed` or `cancelled`.

The queue lives in memory. After a reload it is empty.
