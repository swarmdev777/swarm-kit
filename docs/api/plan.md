# Plan

A plan describes tasks as data. It can come from a file, a form or [a language model](../guides/models.md), because it can only name tools that you registered.

```js
const tools = {
  search:{requires:['query'], actor:'Pim', run:({query}, {signal}) => find(query, signal)},
  write:{requires:['text'], actor:'Odile', run:({text}) => text}
}
const plan = {steps:[
  {id:'hits', tool:'search', with:{query:'moth'}},
  {id:'note', tool:'write', with:{text:'Found ${hits.length} pages. Best: ${hits.0.title}'}}
]}
const crew = createCrew('#desk', compilePlan(plan, tools))
```

## A step

| Field | Meaning |
| --- | --- |
| id | Letters, digits, `_` and `-`. |
| tool | A name from your list. |
| with | Arguments. Strings may contain references. |
| needs | Extra dependencies. References add theirs by themselves. |
| actor | Overrides the actor of the tool. |

## References

`${id}` is the result of a step, `${id.name.0}` a part of it. A string that is only a reference keeps the type of the value. Inside a longer text, strings are inserted as they are and other values as JSON. A missing part becomes an empty text.

Results are inserted once and never read as references again. Only own properties can be reached, so `${a.constructor}` finds nothing.

## Checking

`checkPlan(plan, tools, {most})` returns every problem as a sentence: unknown tools, missing arguments, double names, circles, more than `most` steps (50). `compilePlan` throws the same list as `error.problems`. The sentences are written so that you can send them back to whoever wrote the plan.

A checked plan is well formed. That does not make it wise. Let tools check their arguments, and ask a person before a tool deletes, pays or publishes.
