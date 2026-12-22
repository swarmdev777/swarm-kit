# Tape

Record events once, show them again later. Useful for a replay button, a demo without a backend, or a bug report.

```js
const tape = createTape()
const crew = createCrew('#desk', tasks, {onEvent:event => tape.record(event)})
await crew.run(inputs)
localStorage.lastRun = JSON.stringify(tape)

await playTape(JSON.parse(localStorage.lastRun), event => showStatus(event), {speed:2, longest:800})
```

- `createTape({limit, clock})` keeps the newest 10,000 events. `record` copies the event, so it must be plain data. Leave out functions and DOM nodes.
- `playTape(tape, onEvent, {speed, longest, signal})` resolves with `true` at the end and `false` after an abort. `longest` cuts quiet stretches to that many milliseconds.

The schedule is absolute. If one handler takes long, the next events catch up.

A tape holds results, not the work. If you show one to people, say that it is a replay.
