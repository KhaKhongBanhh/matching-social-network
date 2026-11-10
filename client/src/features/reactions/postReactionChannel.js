import { validProfileId } from '../../services/userProfilePath.js'

// Multiplex watched posts over the existing authenticated socket. Subscriptions
// are volatile and acknowledged; reconnect rebuilds only the live watch set.
export function createPostReactionChannel({ schedule = setTimeout, cancel = clearTimeout, nonce = () => crypto.randomUUID() } = {}) {
  const watches = new Map()
  let socket = null, epoch = 0
  const current = record => socket && watches.get(record.id) === record
  const notify = (record, kind) => {
    const generation = epoch
    for (const listener of record.listeners) Promise.resolve().then(() => {
      if (generation === epoch && watches.get(record.id) === record && record.listeners.has(listener)) return listener({ post_id: record.id, kind })
    }).catch(() => {})
  }
  function subscribe(record) {
    if (!current(record)) return
    cancel(record.timer); record.timer = null
    const generation = epoch, watchId = record.nonce, attempt = ++record.attempt
    socket.timeout(3000).volatile.emit('post_reactions_watch', { post_id: record.id, watch_id: watchId }, (error, result) => {
      if (!current(record) || generation !== epoch || record.nonce !== watchId || record.attempt !== attempt) return
      if (error || result?.post_id !== record.id || result.watch_id !== watchId || typeof result.available !== 'boolean') {
        record.retries++
        record.timer = schedule(() => subscribe(record), Math.min(5000, 500 * 2 ** Math.min(record.retries - 1, 4)))
        return
      }
      record.retries = 0
      cancel(record.timer); record.timer = null
      notify(record, result.available ? 'resume' : 'unavailable')
    })
  }
  function disconnect() {
    epoch++; socket = null
    for (const record of watches.values()) { cancel(record.timer); record.timer = null }
  }
  return {
    watch(postId, listener) {
      if (!validProfileId(postId)) return () => {}
      let record = watches.get(postId)
      if (!record) {
        record = { id: postId, listeners: new Set(), nonce: nonce(), timer: null, retries: 0, attempt: 0 }
        watches.set(postId, record)
      }
      const subscription = event => listener(event)
      record.listeners.add(subscription)
      if (record.listeners.size === 1) subscribe(record)
      return () => {
        record.listeners.delete(subscription)
        if (record.listeners.size || watches.get(postId) !== record) return
        watches.delete(postId); cancel(record.timer)
        if (socket) socket.emit('post_reactions_unwatch', { post_id: postId, watch_id: record.nonce })
      }
    },
    connect(connection) {
      disconnect(); socket = connection
      for (const record of watches.values()) { record.nonce = nonce(); record.retries = 0; subscribe(record) }
    },
    disconnect,
    resume() { for (const record of watches.values()) subscribe(record) },
    receive(event) {
      if (!socket || !validProfileId(event?.post_id) || !['reactions', 'access', 'unavailable'].includes(event.kind)) return
      const record = watches.get(event.post_id)
      if (record) notify(record, event.kind)
    },
    dispose() { disconnect(); watches.clear() },
  }
}
