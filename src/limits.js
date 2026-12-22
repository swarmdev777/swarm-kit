// Three small wrappers for work that can be slow, flaky or rationed.
const aborted = signal => signal.reason ?? new DOMException('Aborted','AbortError')
export function pause(ms, signal) {
  return new Promise((resolve,reject) => {
    if (signal?.aborted) return reject(aborted(signal))
    const stop = () => { clearTimeout(timer); reject(aborted(signal)) }
    const timer = setTimeout(() => { signal?.removeEventListener('abort',stop); resolve() },ms)
    signal?.addEventListener('abort',stop,{once:true})
  })
}

// Runs `act(attempt)` until it succeeds. The wait doubles each time. An error with
// `retry: false`, or one that `when` refuses, is final.
export async function retry(act, {times=3, delay=200, factor=2, jitter=0, longest=30_000, when=()=>true, signal, onRetry}={}) {
  if (!Number.isInteger(times) || times < 1) throw new RangeError('Invalid times')
  for (let attempt = 1;; attempt++) {
    if (signal?.aborted) throw aborted(signal)
    try { return await act(attempt) }
    catch (error) {
      if (attempt >= times || error?.retry === false || signal?.aborted || !when(error,attempt)) throw error
      const wait = Math.min(longest,delay*factor**(attempt-1))
      const ms = Math.max(0,wait*(1+jitter*(Math.random()*2-1)))
      onRetry?.({attempt,error,ms})
      await pause(ms,signal)
    }
  }
}

// Gives `act(signal)` a limited time. The signal it gets is aborted at the end of it.
export async function timeout(act, ms, {signal}={}) {
  if (!(ms > 0)) throw new RangeError('Invalid time')
  const inner = new AbortController(), stop = () => inner.abort(aborted(signal))
  if (signal?.aborted) throw aborted(signal)
  signal?.addEventListener('abort',stop,{once:true})
  const timer = setTimeout(() => inner.abort(new DOMException('Took longer than '+ms+' ms','TimeoutError')),ms)
  try {
    return await Promise.race([
      new Promise((_,reject) => inner.signal.addEventListener('abort',() => reject(inner.signal.reason),{once:true})),
      Promise.resolve().then(() => act(inner.signal))
    ])
  } finally { clearTimeout(timer); signal?.removeEventListener('abort',stop) }
}

// A bucket of `burst` permits that gets one more every `every` milliseconds.
// Callers are served in order.
export function rateLimit({every, burst=1, clock=()=>performance.now()}) {
  if (!(every > 0) || !Number.isInteger(burst) || burst < 1) throw new RangeError('Invalid rate')
  let permits = burst, filled = clock(), line = Promise.resolve()
  function refill() {
    const add = Math.floor((clock()-filled)/every)
    if (add > 0) { permits = Math.min(burst,permits+add); filled += add*every }
    if (permits === burst) filled = clock()
  }
  return {
    take(signal) {
      const turn = line.then(async () => {
        for (;;) {
          if (signal?.aborted) throw aborted(signal)
          refill()
          if (permits) { permits--; return }
          await pause(Math.max(1,filled+every-clock()),signal)
        }
      })
      line = turn.catch(() => {})
      return turn
    },
    get free() { refill(); return permits }
  }
}
