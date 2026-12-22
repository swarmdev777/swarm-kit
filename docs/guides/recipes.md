# Recipes

## A flaky service with a quota

```js
const gate = rateLimit({every:500, burst:2})
const get = (url, signal) => retry(async () => {
  await gate.take(signal)
  return timeout(async inner => {
    const reply = await fetch(url, {signal:inner})
    if (!reply.ok) throw Object.assign(new Error('HTTP ' + reply.status), {retry:reply.status >= 500})
    return reply.json()
  }, 8000, {signal})
}, {times:4, jitter:.3, signal})
```

The order matters: each try takes its own permit and has its own time. See [limits](../api/limits.md).

## One task for each item

The list of tasks is ordinary data, so build it.

```js
const pages = ['a', 'b', 'c']
const tasks = [
  ...pages.map(id => ({id, actor:'Pim', at:id, to:'sum', run:({signal}) => get('/' + id, signal)})),
  {id:'sum', needs:pages, at:'sum', run:({deps}) => Object.values(deps).length}
]
```

They share one actor here and run one after the other. Leave `actor` out to run them side by side.

## Go on although something failed

A dependent task is blocked when a task throws. If a missing part is fine, catch it and return a value that says so:

```js
run:async ({signal}) => { try { return await get('/extra', signal) } catch { return null } }
```

## Ask a person in the middle

```js
{id:'approve', needs:['draft'], run:({signal}) => bus.next('approve.*', {signal}).then(m => {
  if (m.topic !== 'approve.yes') throw new Error('Declined')
})}
```

The buttons publish `approve.yes` or `approve.no` on a [bus](../api/bus.md). Everything after this task waits.

## Search what a crawl has read

```js
const {pages} = await crawler.run(start)
const memory = createMemory([...pages.values()].map(p => ({id:p.url, title:p.title, text:p.text})))
```

## Show a finished run again

Record `onEvent` on a [tape](../api/tape.md) and play it with `longest:800`, so that nobody waits through the slow parts.
