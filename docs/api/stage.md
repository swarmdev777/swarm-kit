# Stage and cursors

Use a stage when you direct the scene yourself: a tour, a review, an onboarding. The Inbox, Ledger, Review and Rescue [examples](../examples.md) are built with it.

```js
import {createStage, validateSteps} from 'swarm-kit'

const stage = createStage(root, layer, {onEvent:e => log(e.detail)})
await stage.sequence([
  [{actor:'Pim', verb:'mark', to:'line-7'}, {actor:'Odile', verb:'point', to:'result'}],
  {actor:'Bruno', verb:'carry', from:'line-7', to:'note', value:'80 ms'}
])
```

`root` holds the targets. `layer` is an empty element placed over it, which gets the canvas and lets clicks through.

## Stage

- `cue(step)` plays one step. It resolves with `false` if the scene was revised or destroyed in the meantime.
- `sequence(steps)` plays steps in order. Steps in an inner array play together.
- `revise()` drops everything that is playing. Call it when the visitor changes something.
- `event(actor, detail)` reports a line of text without moving a cursor.
- `destroy()` removes the canvas. `signal` aborts at the same moment.

## A step

| Field | Meaning |
| --- | --- |
| actor | Name on the cursor. |
| verb | `carry` travels between targets. `fail` and `check` add a status. Other verbs highlight one target. |
| to, from | Target names. Only `carry` uses `from`. |
| targets | The first target is a fallback when `to` is absent. A fan cue uses one pointer. |
| value | Optional text next to the actor name. |
| ms | Duration, at most 6000. |

`validateSteps(root, steps)` returns a list of problems: unknown verbs, missing targets, one actor twice in parallel. Use it while you write a scene.

## Cursors

The public renderer uses the same pointer and outline for all cues. A new cue replaces that
actor’s current cue. Positions follow the target element while it remains mounted. If you
replace an element, send another cue after mounting it. Labels can overlap on dense layouts.

`createCursors(layer, {root, cast, reducedMotion})` is the drawing alone: `play(cue, signal)`, `clear()`, `still()` and `destroy()`. `still()` is true when nothing would be drawn. A [crew](crew.md) uses this object directly.
