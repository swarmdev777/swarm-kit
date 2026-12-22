# Screen

`createScreen({window, rules, limit})` watches many streams at once and says when a rule starts to hold. Each key has its own rolling window.

```js
const screen = createScreen({window:60_000, rules:[
  {id:'burst', when:s => s.count > 40, cooldown:30_000, say:s => s.count + ' a minute'},
  {id:'one actor', when:s => s.count > 8 && s.share > .6}
]})
socket.onmessage = ({data}) => {
  for (const alert of screen.push(JSON.parse(data))) notify(alert.key, alert.note)
}
```

## Events

`{key, t, value, actor}`. `t` is any clock in milliseconds. `value` defaults to 1 and `actor` is optional. Late events are sorted into place, and events older than the window are ignored.

## Statistics

| Field | Meaning |
| --- | --- |
| count, sum, mean | Over the window. |
| min, max, first, last | Values. |
| actors | Distinct actors. |
| leader, share | The largest actor and its part of the absolute volume. |

A rule gets these and `{key, events, t}`, where `events` is the window itself. Do not change it.

## When a rule reports

Once, at the event that makes it true. It can report again after it has stopped holding and the `cooldown` has passed. `advance(now)` lets time pass for quiet streams, so a burst that simply ends is released.

`stats(key)`, `active(key)`, `keys()` and `forget(key)` do what they say. `limit` caps the events kept per key, 5,000 by default.

A screen finds patterns that you described. It predicts nothing. The Signals [example](../examples.md) runs it on a generated market.
