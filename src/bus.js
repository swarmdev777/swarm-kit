// Messages between parts that do not know each other. Topics are words joined by
// dots. In a pattern, * stands for one word and ** for all that follow.
export function createBus({history=100}={}) {
  const listeners = new Set(), past = []
  let count = 0
  function compile(pattern) {
    if (typeof pattern !== 'string' || !/^(?:[\w-]+|\*)(?:\.(?:[\w-]+|\*))*(?:\.\*\*)?$|^\*\*$/.test(pattern)) throw new TypeError('Invalid pattern '+pattern)
    const words = pattern.split('.')
    return topic => {
      const parts = topic.split('.')
      for (let i = 0; i < words.length; i++) {
        if (words[i] === '**') return parts.length > i
        if (parts[i] === undefined || words[i] !== '*' && words[i] !== parts[i]) return false
      }
      return parts.length === words.length
    }
  }
  function publish(topic, data) {
    if (typeof topic !== 'string' || !/^[\w-]+(?:\.[\w-]+)*$/.test(topic)) throw new TypeError('Invalid topic '+topic)
    const message = Object.freeze({n:++count,topic,data,at:Date.now()}), errors = []
    past.push(message)
    if (past.length > history) past.shift()
    // One broken listener does not keep the message from the others.
    for (const l of [...listeners]) if (listeners.has(l) && l.matches(topic)) try { l.act(message) } catch (error) { errors.push(error) }
    if (errors.length) queueMicrotask(() => { throw errors.length === 1 ? errors[0] : new AggregateError(errors,'Listeners failed') })
    return message
  }
  function subscribe(pattern, act, {replay=0, signal}={}) {
    const listener = {matches:compile(pattern),act}
    if (signal?.aborted) return () => {}
    if (replay) past.filter(m => listener.matches(m.topic)).slice(-replay).forEach(act)
    listeners.add(listener)
    const stop = () => { listeners.delete(listener); signal?.removeEventListener('abort',stop) }
    signal?.addEventListener('abort',stop,{once:true})
    return stop
  }
  // The next message that fits.
  function next(pattern, {where=()=>true, signal}={}) {
    return new Promise((resolve,reject) => {
      if (signal?.aborted) return reject(signal.reason)
      const fail = () => { stop(); reject(signal.reason) }
      const stop = subscribe(pattern,message => {
        if (!where(message)) return
        stop(); signal?.removeEventListener('abort',fail); resolve(message)
      })
      signal?.addEventListener('abort',fail,{once:true})
    })
  }
  return {publish, subscribe, next, history:(pattern='**') => past.filter(m => compile(pattern)(m.topic)), get listeners() { return listeners.size }}
}
