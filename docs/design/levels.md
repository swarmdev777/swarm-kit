# The crawler finishes a level first

A single reader takes the next page from a list. In breadth-first mode it appends
the links it finds. Every item already on the list gets its turn before those links.
This makes the reported depth useful for the site audit.

Depth-first mode puts new links at the front. A URL beyond the depth limit can turn
up again on a shorter path. Only accepted links enter the visited set.

A slow load delays the whole crawl. Pass the signal to your loader and give requests
a [timeout](../api/limits.md). See the [crawler API](../api/crawler.md) for limits.
