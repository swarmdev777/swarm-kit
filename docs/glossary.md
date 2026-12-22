# Glossary

| Term | Meaning |
| --- | --- |
| Actor | Who does a task. Has one cursor and one task at a time. |
| Blocked | A task that never started because something it needs failed. |
| Bus | Messages by topic between parts that do not know each other. See [bus](api/bus.md). |
| Crew | A workflow with cursors. See [crew](api/crew.md). |
| Cue | One movement of one cursor. |
| Job | One item in a [queue](api/queue.md). |
| Pace | The least time a task stays on screen. See [concepts](concepts.md). |
| Pass | One call of `run`. |
| Plan | A list of steps written as data. See [plan](api/plan.md). |
| Reused | A task that kept its last result because nothing before it changed. |
| Screen | Rules over rolling windows of live events. See [screen](api/screen.md). |
| Span | The time between start and end of a task. See [trace](api/trace.md). |
| Stage | A canvas and a script for cursors. See [stage](api/stage.md). |
| Tape | Recorded events with their times. See [tape](api/tape.md). |
| Target | An element with `data-target`. |
| Tool | A function that a plan may call. |
