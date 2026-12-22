# Getting started

You need a browser with ES modules, or Node 20 for the parts without a screen. There is no build step and the core has no dependencies.

## Install

Copy the `src` folder into your project, or install the repository folder with npm:

```sh
npm install ../swarm-kit
```

The package also has a [command line](api/cli.md) for task files.

## A first crew

Mark the places on your page with `data-target`. Then describe the tasks.

```html
<main id="desk">
  <p data-target="log">Build log</p>
  <p data-target="answer">Answer</p>
</main>
<script type="module">
import {createCrew} from './src/index.js'

const crew = createCrew('#desk', [
  {id:'read', actor:'Pim', at:'log', to:'answer', say:lines => lines.length + ' lines',
    run:async ({input, signal}) => (await (await fetch(input, {signal})).text()).split('\n')},
  {id:'errors', actor:'Odile', needs:['read'], at:'answer', verb:'check',
    run:({deps}) => deps.read.filter(line => line.includes('ERROR')).length}
])

const {status, values} = await crew.run({read:'/build.log'})
if (status === 'done') console.log(values.errors, 'errors')
</script>
```

Pim's cursor works on the log until the file has arrived, carries the line count to the answer, and Odile's cursor takes over. If the file is missing, Pim shows a red cross and `errors` is reported as blocked.

## Common mistakes

- **Nothing moves.** The visitor may prefer reduced motion, or the tab is hidden. The tasks still run. See [accessibility](guides/accessibility.md).
- **A cursor stays away.** No visible element has that `data-target`. Use `validateSteps` from the [stage](api/stage.md) while you develop.
- **A task did not run again.** Its input is the same object as before, so its result was reused. Pass a new value or use `force`. See [concepts](concepts.md).
- **An old answer appears late.** Check `status` before you use the values. A run that was replaced ends as `cancelled`.

## Next

Read the [concepts](concepts.md), look through the [recipes](guides/recipes.md), then open the [examples](examples.md).
