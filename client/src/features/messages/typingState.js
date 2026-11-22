export function createTypingState(now = () => Date.now(), schedule = setTimeout, cancel = clearTimeout) {
  let leases = new Map(), listeners = new Set(), timer = null
  const publish = event => listeners.forEach(fn => fn(event))
  function prune() {
    timer = null
    for (const [key, lease] of leases) if (lease.until <= now()) leases.delete(key)
    publish(); arm()
  }
  function arm() {
    if (timer !== null) cancel(timer)
    timer = leases.size ? schedule(prune, Math.max(0, Math.min(...[...leases.values()].map(lease => lease.until)) - now())) : null
  }
  return {
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
    receive(event, typing) {
      const key = `${event.user_id}:${event.lease_id}`
      if (typing) leases.set(key, { ...event, until: now() + Math.min(event.expires_in_ms, 5000) })
      else if (leases.get(key)?.conversation_id === event.conversation_id) leases.delete(key)
      publish(); arm()
    },
    users(id) { return [...new Set([...leases.values()].filter(lease => lease.conversation_id === id && lease.until > now()).map(lease => lease.user_id))].sort() },
    clear() { leases.clear(); if (timer !== null) cancel(timer); timer = null; publish() },
  }
}
export function createTypingSender(realtime, id, now = () => Date.now(), schedule = setTimeout, cancel = clearTimeout) {
  let last = -Infinity, timer = null, typing = false
  function stop() {
    if (timer !== null) cancel(timer)
    timer = null
    if (typing) realtime?.typing(id, false)
    typing = false; last = -Infinity
  }
  return {
    stop,
    input(content) {
      if (!content.trim()) return stop()
      typing = true
      if (now() - last >= 1500) { realtime?.typing(id, true); last = now() }
      if (timer !== null) cancel(timer)
      timer = schedule(stop, 3000)
    },
  }
}
