# Cancelling belongs to the scheduler

**Decision:** a new `run` replaces the one before it, and the old promise resolves at once with `cancelled`.

**Why:** most crews react to something a visitor edits. Without this rule every page needs its own guard against late answers, and one of them forgets it.

**Options that lost**

- *Queue the runs.* The visitor would wait for answers to questions they have already changed.
- *Reject the old promise.* Being replaced is normal and not an error. A rejection would fill consoles.
- *Wait until old tasks have stopped.* A task that ignores its signal could then block the page.

**Price:** a task that ignores its signal still runs to its end without anybody listening. The [workflow](../api/workflow.md) page says so.
