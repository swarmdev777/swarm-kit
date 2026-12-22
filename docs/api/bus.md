# Bus

`createBus({history})` passes messages between parts of a page that do not know each other.

```js
const bus = createBus()
bus.subscribe('crew.*.done', message => log(message.topic, message.data))
bus.publish('crew.errors.done', 14)
```

## Topics and patterns

A topic is made of words joined by dots. In a pattern, `*` stands for exactly one word and `**` at the end for one or more. `**` alone means everything.

## Methods

- `publish(topic, data)` calls the listeners right away, in the order they subscribed, and returns the message `{n, topic, data, at}`.
- `subscribe(pattern, act, {replay, signal})` returns a function that stops it. `replay` first repeats that many old messages.
- `next(pattern, {where, signal})` resolves with the next message that fits.
- `history(pattern)` lists the kept messages, 100 by default.

A listener that throws does not stop the others. Its error still reaches the global error handler, so it is not lost.

## Connect a crew

```js
createCrew('#desk', tasks, {onEvent:({id, status, value}) => bus.publish(`crew.${id}.${status}`, value)})
```

The bus works inside one page. For other tabs or a server, forward messages yourself. To keep them with their times, use a [tape](tape.md).
