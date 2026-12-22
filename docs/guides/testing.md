# Testing your crews

Test tasks as plain functions first. They need no kit at all. For the graph, use the scheduler in Node:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorkflow} from 'swarm-kit/workflow'
import {tasks} from './tasks.js'

test('a missing file blocks the report', async () => {
  const {states} = await createWorkflow(tasks).run({read:'/nowhere'})
  assert.deepEqual(states, {read:'failed', report:'blocked'})
})
```

The [workflow](../api/workflow.md) ignores `at`, `to` and `verb`, so you can pass it the same task list as the [crew](../api/crew.md).

## In a browser

- Set `pace` to 0 or emulate reduced motion. The tests then do not wait for cursors.
- Wait for your own result element, not for a number of seconds.
- Change the input several times during a run and check that only the last answer appears.

`test/browser/run.mjs` in this repository drives an installed Chrome over its debugging port without any package. It checks every example, reduced motion, a narrow screen and interrupted runs:

```sh
npm run test:browser
```
