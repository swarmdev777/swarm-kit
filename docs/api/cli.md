# Command line

```sh
npx swarm-kit run tasks.mjs -i read=notes.txt
npx swarm-kit graph tasks.mjs > graph.mmd
npx swarm-kit check tasks.mjs
```

With the kit installed in a project, `npx` finds it. Inside this repository, use `node bin/swarm-kit.mjs`.

The file is a module that exports `tasks`, or `plan` together with `tools`. It may also export `inputs`.

| Command | What it does |
| --- | --- |
| run | Runs the tasks, prints events as they happen, then a timeline and the longest chain. |
| graph | Prints the graph as Mermaid text. Runs nothing. |
| check | Reports problems in the graph or the plan. Runs nothing. |

| Option | Meaning |
| --- | --- |
| -i, --input id=value | Input for one task. Valid JSON is read as JSON, anything else as text. |
| -c, --concurrency n | Tasks at once. |
| --json | Only the result, as JSON. |

It ends with 0 when all went well, 1 when a task failed or a check found something, and 2 when the call was wrong. Ctrl+C cancels the run and still prints what happened.

Loading a file runs its code, for `check` and `graph` too. Do not point it at files you do not trust. A [plan](plan.md) inside a file you wrote is safe to exchange.

Try `node bin/swarm-kit.mjs run examples/cli/release.mjs`. See [trace](trace.md) for the parts behind the output.
