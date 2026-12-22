# Limits

Small wrappers for work that is slow, flaky or rationed. They work with any function.

## retry(act, options)

```js
const page = await retry(attempt => load(url), {times:4, delay:300, jitter:.3, when:e => e.status !== 404})
```

| Option | Default | Meaning |
| --- | --- | --- |
| times | 3 | Tries in total. |
| delay, factor | 200, 2 | First wait in milliseconds, and how it grows. |
| longest | 30000 | No wait is longer than this. |
| jitter | 0 | Random part of the wait, from 0 to 1. Use it when many clients retry. |
| when | always | `(error, attempt)`. Return false to give up. |
| signal, onRetry | none | Stop early, or watch. |

An error with `retry: false` is final. Only repeat work that is safe to do twice.

## timeout(act, ms, {signal})

Calls `act(signal)` and rejects with a `TimeoutError` when the time is up. The signal is aborted at the same moment. Work that ignores the signal goes on in the background, but its result is dropped.

## rateLimit({every, burst})

```js
const gate = rateLimit({every:1000, burst:5})
await gate.take(signal) // before each request
```

Lets `burst` callers through at once, then one for every `every` milliseconds, in order. Somebody who leaves the line does not use up a permit. It counts inside one page or process. Two tabs have two limits.

## pause(ms, signal)

A delay that an abort cuts short.

All of them fit into a task of a [workflow](workflow.md) or the `work` of a [queue](queue.md). The [recipes](../guides/recipes.md) combine them.
