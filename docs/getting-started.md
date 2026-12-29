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
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Order average · swarm-kit</title>
<link rel="icon" href="data:,">
<main id="desk">
  <p data-target="orders">Orders: 12, 7, 30, 4, 19</p>
  <p data-target="summary">Count and total</p>
  <output data-target="average">Calculating…</output>
</main>
<script type="module">
import {createCrew} from './src/index.js'

const crew = createCrew('#desk', [
  {id: 'count', actor: 'Pim', at: 'orders', to: 'summary',
    run: ({input}) => input.length},
  {id: 'total', actor: 'Odile', at: 'orders', to: 'summary',
    run: ({input}) => input.reduce((a, b) => a + b, 0)},
  {id: 'average', actor: 'Bruno', needs: ['count', 'total'],
    at: 'summary', to: 'average', run: ({deps}) => deps.total / deps.count}
])

const orders = [12, 7, 30, 4, 19]
const {values} = await crew.run({count: orders, total: orders})
document.querySelector('output').textContent = 'Average: ' + values.average
</script>
</html>
```

Save the page at the repository root and serve it with `npm start`. Pim counts the orders and
Odile calculates their total. Bruno waits for both results before dividing 72 by 5.

## Common mistakes

- **Nothing moves.** The visitor may prefer reduced motion, or the tab is hidden. The tasks still run. See [accessibility](guides/accessibility.md).
- **A cursor stays away.** No visible element has that `data-target`. Use `validateSteps` from the [stage](api/stage.md) while you develop.
- **A task did not run again.** Its input is the same object as before, so its result was reused. Pass a new value or use `force`. See [concepts](concepts.md).
- **An old answer appears late.** Check `status` before you use the values. A run that was replaced ends as `cancelled`.

## Next

Read the [concepts](concepts.md), look through the [recipes](guides/recipes.md), then open the [examples](examples.md).
