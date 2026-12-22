# Workflow

`createWorkflow(tasks, options)` is a scheduler for a small graph of tasks. It runs in browsers and in Node.

```js
import {createWorkflow} from 'swarm-kit'

const flow = createWorkflow([
  {id:'before', run:({input}) => Number(input)},
  {id:'after', run:({input}) => Number(input)},
  {id:'ratio', needs:['before', 'after'], run:({deps}) => deps.before / deps.after}
], {concurrency:2, reuse:true})

const {values} = await flow.run({before:18, after:12})
console.log(values.ratio) // 1.5
```

## Options

| Option | Default | Meaning |
| --- | --- | --- |
| concurrency | 4 | How many tasks may run at once. |
| reuse | false | Keep results of unchanged tasks. A [crew](crew.md) turns this on. |

## A task

| Field | Meaning |
| --- | --- |
| id | Unique name. Also the key of its input and its result. |
| run | Receives `{id, actor, input, deps, signal}`. |
| needs | Ids of tasks that must finish first. |
| actor | One actor never runs two tasks at the same time. |

Unknown ids, duplicates and cycles throw when you create the workflow, not later in a run.

## run(inputs, options)

Inputs are keyed by task id. Options are `signal`, `force` and `onEvent`. The promise resolves with:

- `status`: `done`, `failed` or `cancelled`.
- `values` and `errors`, keyed by task id.
- `states`: the final [state](../concepts.md) of every task.
- `events`: `{id, actor, status, ms}` in the order they happened.

It rejects only for a mistake in the call, such as an input for a task that does not exist. `onEvent` also receives `value` or `error`.

## Cancelling

A new `run`, `flow.cancel()` or your own signal ends the pass. The promise resolves right away, even if a task ignores its signal. The scheduler cannot undo what such a task still does, so pass the signal on:

```js
run:async ({input, signal}) => (await fetch(input, {signal})).json()
```

## Limits

Tasks share one thread. Two long calculations do not run in parallel unless you put them into workers. The whole graph lives in memory and a reload forgets it.
