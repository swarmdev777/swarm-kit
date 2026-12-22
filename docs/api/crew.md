# Crew

`createCrew(root, tasks, options)` is a [workflow](workflow.md) whose tasks have cursors. `root` is an element or a selector.

## Extra fields of a task

| Field | Meaning |
| --- | --- |
| at | The `data-target` where the cursor works while the task runs. |
| to | The `data-target` that receives the result. |
| verb | What it does there: `mark` (default), `point`, `type`, `check` or `fan`. |
| say | Turns the value into the text on the tag. Strings and numbers show themselves. |

A task without `at` runs without a cursor.

## Options

| Option | Default | Meaning |
| --- | --- | --- |
| pace | 0.5 | Least time on screen, from 0 to 1. See [concepts](../concepts.md). |
| cast | a palette | Color for each actor, such as `{Pim:'#ff7348'}`. |
| concurrency | 4 | As in the workflow. |
| reuse | true | As in the workflow. |
| reducedMotion | system setting | Set `true` to draw nothing. |
| onEvent | none | `{id, actor, status, ms, value, error}` |

## Methods

- `crew.run(inputs, {force, signal})` resolves like a workflow, plus `work`: the milliseconds each task took itself.
- `crew.pace` can be read and set at any time.
- `crew.stop()` cancels the pass and clears the cursors.
- `crew.destroy()` also removes the canvas.

## What the visitor sees

| Event | Cursor |
| --- | --- |
| running | Works on `at` until the task ends. |
| done | Carries the value from `at` to `to`. |
| failed | A red pointer marks `at` as failed. |
| reused, blocked | Nothing. |

For scenes that are not driven by tasks, use the [stage](stage.md).
