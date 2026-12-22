# Find out what went wrong

## Look at the states first

```js
const {status, states, errors} = await crew.run(inputs)
console.table(states)
```

`blocked` points to the task before it. The original error is in `errors` under the id of the task that threw, with its stack.

## Questions and where to look

| Question | Look at |
| --- | --- |
| Why did it take so long? | `toText(events)` and `criticalPath` in [trace](../api/trace.md). |
| Why did this not run again? | Its state is `reused`. Same input by `Object.is`. |
| Why is this always cancelled? | Something calls `run` again, often an effect or an input event. |
| Why does no cursor appear? | `validateSteps` from the [stage](../api/stage.md), then reduced motion. |
| Why is one actor so slow? | One actor does one task at a time. Give a task another actor. |

## Draw the graph

`toMermaid(tasks, states)` colors every task by its state. Paste the text into any Mermaid viewer, or into a GitHub issue.

## Run it without a page

Export the tasks from a module and use the [command line](../api/cli.md). If it works there, the problem is in the page.

## Keep a run

Record it on a [tape](../api/tape.md) and attach the JSON to a bug report. Look through it first: it contains the values of your tasks.
