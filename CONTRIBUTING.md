# Contributing

Bug reports with a small example are the most useful thing you can send.

## Setup

Node 20 or newer, Python 3 for `npm start`, and Chrome for the browser tests. `npm install` fetches TypeScript and nothing else.

## Before you open a pull request

1. Run `npm run check`.
2. Add a test that fails without your change. Logic belongs in `test/*.test.js`. Things only a browser can show belong in `test/browser/run.mjs`.
3. Update the page in `docs/` and the types if you changed something public. `test/docs.test.js` checks links and names.
4. Add a line to the changelog.

## Style

- Modules stay small, without dependencies. A lower layer never imports a higher one, see the [architecture](docs/architecture.md).
- Comments explain why, not what.
- An example says what is real in it and what is staged. Add it to [the list](docs/examples.md).
- No recorded data of real people, companies or markets in examples.

## New pictures

`npm run media -- incident` records the GIF and still of one example, and `npm run video` the demo video. Both need `ffmpeg`.
