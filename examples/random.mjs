// The same numbers for the same seed, so that every generated case can be tested.
export function random(seed) {
  let a = Math.imul(seed,2654435761)>>>0
  const next = () => {
    a = a+0x6D2B79F5|0
    let t = Math.imul(a^a>>>15,1|a)
    t = t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
  next.pick = list => list[Math.floor(next()*list.length)]
  next.between = (low, high) => low+next()*(high-low)
  return next
}
