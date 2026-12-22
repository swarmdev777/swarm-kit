# Connect a model

The kit never calls a model. A task is a function, so you connect whichever service you use.

```js
async function ask(prompt, signal) {
  const reply = await fetch('/api/ask', {method:'POST', signal,
    headers:{'content-type':'application/json'}, body:JSON.stringify({prompt})})
  if (!reply.ok) throw new Error('The model answered ' + reply.status)
  return (await reply.json()).text
}

createCrew('#desk', [
  {id:'draft', actor:'Pim', at:'brief', to:'draft', say:() => 'Draft',
    run:({input, signal}) => ask('Write a summary:\n' + input, signal)},
  {id:'check', actor:'Odile', needs:['draft'], at:'draft', verb:'check',
    run:({deps, signal}) => ask('List unsupported claims:\n' + deps.draft, signal)}
], {pace:0})
```

## Rules worth keeping

- **Keep keys on your server.** `/api/ask` is your endpoint. A key in browser code belongs to everyone who opens the page.
- **Use pace 0.** Model calls are slow enough to watch.
- **Pass the signal on**, all the way to the provider, or a cancelled pass still costs money.
- **Limit concurrency** to what your quota allows.
- **Name actors after their job.** A cursor called after a model says that this model did the work, so only do that when it is true.
- **Treat model output as text.** Put it into the page with `textContent`.

## Let a model write the plan

Ask for steps as JSON, check them, and send the problems back if there are any. The model can only choose from your tools.

```js
let plan = JSON.parse(await ask(request, signal)), problems = checkPlan(plan, tools)
if (problems.length) plan = JSON.parse(await ask(request + '\nFix this:\n' + problems.join('\n'), signal))
const crew = createCrew('#desk', compilePlan(plan, tools))
```

The [plan](../api/plan.md) page says what the check covers. It does not judge whether the plan is a good idea.

A thrown error blocks only the tasks that need the answer. See the [workflow](../api/workflow.md). For tests, replace `ask` with a function that returns fixed text, as shown in [testing](testing.md).
