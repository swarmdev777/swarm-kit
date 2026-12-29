# Changelog

## 0.5.0 (29 December 2026)

- The public canvas uses one named pointer and an outline per actor. Carries move in a straight line. A fan highlights a single target.
- The crawler visits pages sequentially. Remove `concurrency` and `perHost` from crawler options. A delay now applies between any two reads.
- Depth-first traversal can revisit a link rejected earlier for being too deep.
- The workflow and task queue retain their concurrency settings.

## 0.4.0 (22 December 2026)

First version in its own repository.

- **New:** `createCrew` joins the workflow to the cursors, with `pace` for the least time on screen.
- **New:** queue, plan, trace, bus and limits.
- **New:** crawler, memory, screen and tape.
- **New:** a command line to run, draw and check task files.
- **New:** cursors can show a failure. Names and colors are up to the page.
- **New:** `onEvent` receives the value or error of a task.
- **New:** types, documentation, design notes, a browser test suite, a benchmark and a demo video.
- **New:** Incident, Inbox, Ledger, Site audit, Timeline, Signals, Page check, Build graph, Race and Verbs examples.
- **Changed:** `createSwarm` is now `createStage`.

## 0.2.0 (19 December 2026)

Part of the Swarm It site.

- Workflow with dependencies, limits, cancelling and reuse.
- Review, Studio and Rescue examples.

## Before

The cursors and the stage started inside the Swarm It site.
