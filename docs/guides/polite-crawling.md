# Crawl real sites politely

A browser page can only read other sites that allow it with CORS. Real crawls therefore run in Node or behind your own server. The [crawler](../api/crawler.md) is the same.

```js
import {createCrawler, parseRobots} from 'swarm-kit'

const agent = 'ExampleBot/1.0'
const robots = new Map()
async function rules(url) {
  const {origin} = new URL(url)
  if (!robots.has(origin)) robots.set(origin, fetch(origin + '/robots.txt', {headers:{'user-agent':agent}})
    .then(async r => {
      if (r.status >= 500) throw new Error('robots.txt is not available')
      return parseRobots(r.ok ? await r.text() : '', agent)
    }))
  return robots.get(origin)
}

const crawler = createCrawler({delay:2000, maxPages:50, async load(url, {signal}) {
  if (!(await rules(url)).allows(url)) throw new Error('Closed by robots.txt')
  const reply = await fetch(url, {signal, headers:{'user-agent':agent}})
  if (!reply.ok) throw new Error('HTTP ' + reply.status)
  return readPage(await reply.text(), url) // your HTML parser
}})
```

## Checklist

- One request at a time for each host, with a pause. Two seconds is a fair start. Raise it to the site's `crawl-delay` if that is longer.
- Say who you are in the user agent.
- Stop on 403 and 429. Do not retry with another identity.
- Set `maxPages` and `maxDepth` before the first run, not after.
- Read pages, do not republish them. Text and images belong to their authors.

## If visitors choose the address

Then your server fetches what strangers type. Allow only `https` on port 443, resolve the name yourself, refuse private and local addresses, and check every redirect again. The crawler does none of this for you. `canonical` only refuses other protocols and addresses with a password.
