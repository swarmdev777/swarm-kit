# Accessibility

The cursors are decoration. Everything they show must also exist as text in the page.

## What the kit does

- The canvas is hidden from screen readers and lets every click through.
- With `prefers-reduced-motion`, nothing is drawn and [pace](../concepts.md) has no effect. Tasks finish as fast as they can.
- Cursors never take focus, scroll the page or type into your fields.

## What you should do

- Put results into real elements. Give the final one `role="status"`, so that it is announced once.
- Do not announce every event. A crew with six tasks makes at least twelve of them.
- Do not rely on cursor color. Names are printed on the tags for this reason.
- Keep controls usable while cursors move. A click should win: call `run` again, or `revise` on a [stage](../api/stage.md).

## Check it

Turn on reduced motion in your system settings and use the page with the keyboard. All answers should be there. The [test guide](testing.md) shows how to do this in a script.
