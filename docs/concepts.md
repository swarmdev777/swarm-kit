# Concepts

Five words cover the whole kit.

## Task

A function with a name. It gets an input, the results of the tasks it needs, and an abort signal. It returns a value or a promise. The kit does not care what happens inside: a fetch, a worker, some arithmetic or [a call to a model](guides/models.md).

## Actor

Who does the task. An actor has one cursor and works on one task at a time, even when the limit would allow more. Two tasks with the same actor therefore run one after the other. Without a name, a task is its own actor.

## Target

An element with a `data-target` attribute. The cursor follows that element as it moves. Send a fresh cue after replacing a target.

## Pass

One call of `run`. A pass works on one set of inputs from start to end. Starting a new pass cancels the one before it, so results of old inputs never mix with new ones. Each task ends a pass in one of these states:

| State | Meaning |
| --- | --- |
| done | It ran and returned a value. |
| reused | Nothing it depends on changed, so the last value still holds. |
| failed | It threw. The error is in `errors`. |
| blocked | Something it needs failed. |
| cancelled | The pass ended before the task did. |

A failure does not stop the pass. Tasks that do not depend on it still finish.

## Pace

Real work is often too quick to follow. `pace` sets the least time a task stays on screen, from 0 to 1. At 0 nothing waits for a cursor. At 1 each task shows for at least 1.5 seconds. Slow work is not slowed further, apart from the handoff. The result always tells the two apart: `work` holds the time the tasks took themselves.

If people might take the show for the workload, print both numbers. The [page check](../examples/check/index.html) does.

## Reuse

After a complete pass the scheduler keeps every value. In the next pass a task runs again only if its input changed or a task before it ran again. Inputs are compared with `Object.is`, so treat them as immutable. The [workflow page](api/workflow.md) has the details.
