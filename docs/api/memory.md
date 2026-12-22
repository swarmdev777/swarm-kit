# Memory

`createMemory(documents)` is a full-text index with BM25 ranking. It lives in memory and has no setup.

```js
const memory = createMemory()
memory.add({id:'a', title:'Moth care', text:'Moths rest by day.', url:'/moths'})
const [hit] = memory.search('moths day')
console.log(hit.excerpt, hit.doc.url)
```

## Methods

- `add(document)` needs an `id`. An existing id is replaced. Extra fields come back in `hit.doc`.
- `remove(id)` returns whether it was there.
- `search(query, {limit, filter})` returns `{id, score, matched, excerpt, doc}`, best first.
- `get(id)`, `size`, and `toJSON()` for saving. Pass the saved list to `createMemory` to load it.

## How it ranks

A word counts more when few documents have it, and less in long documents. Words in the title count three times. Documents that match more of the query usually win, but one rare word can beat two common ones.

## What it does not do

It matches whole words exactly as written. There is no stemming, no synonyms and no understanding of meaning. Search for *cancel* does not find *cancelled*. If you need meaning, compute embeddings in your own task and keep this index for exact terms.

It is meant for thousands of documents, not millions. See [performance](../guides/performance.md).
