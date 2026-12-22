# Crawler

`createCrawler(options)` visits one page at a time, starting from one or more URLs. You supply `load(url, {depth, parent, signal})`. It returns an object with `links`, plus anything else you want back.

```js
import {createCrawler, parsePage} from 'swarm-kit'

const crawler = createCrawler({
  load:async (url, {signal}) => parsePage(await (await fetch(url, {signal})).text(), url),
  follow:url => url.startsWith('https://docs.example/'),
  maxPages:40
})
const {pages, failed, links} = await crawler.run('https://docs.example/')
```

## Options

| Option | Default | Meaning |
| --- | --- | --- |
| strategy | breadth | `breadth` or `depth`. |
| delay | 0 | Milliseconds to wait after a read before starting the next one, across all hosts. |
| maxPages | 100 | Pages to load, failures included. |
| maxDepth | 3 | Links away from the start. |
| follow | everything | `(url, {depth, parent})`. Starting pages are always read. |
| onEvent | none | `found`, `skipped`, `reading`, `read` and `failed`. |

## Order

**Breadth first** adds links to the end of the list. With a fixed set of links, the first visit to a page takes the shortest path.

**Depth first** puts links at the front of the list in page order. A link that was too deep on one path can still be reached by a shorter path.

**Upgrading from 0.4** — remove `perHost` and `concurrency` from crawler options. The reader accepts one page at a time. The JavaScript entry point accepts an old limit of 1 and reports other values as a configuration error. Workflow and queue limits are unchanged.

## Result

`status` is `done`, `limited` when the page budget ran out, or `cancelled`. `pages` maps each address to what `load` returned plus `depth` and `parent`. `failed` maps addresses to errors. `links` lists every `[from, to]` pair, repeated links included. `waiting` counts pages that were found but not read.

## Helpers

- `canonical(url, base)` gives a page one spelling: no fragment, no tracking parameters. It returns `null` for anything but plain `http` and `https`.
- `parsePage(html, url)` reads title, text blocks and links with the browser's parser. Scripts do not run and images do not load.
- `parseRobots(text, agent)` returns `allows(url)` and `delay`. See [polite crawling](../guides/polite-crawling.md).

Give the pages to a [memory](memory.md) to search them. The Site audit [example](../examples.md) turns a crawl into a report.
