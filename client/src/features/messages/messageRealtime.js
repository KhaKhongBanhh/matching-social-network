import { createTypingState } from './typingState.js'
import { validProfileId } from '../../services/userProfilePath.js'

export function createMessageRealtime(session, socketFactory) {
  let state = { status: 'offline' }, active = false, connection = null, connected = false, pending = 0, authRetry = false, generation = 0
  const typingState = createTypingState()
  const listeners = new Set(), consumers = new Set()
  function publish(status) { state = { status }; listeners.forEach(fn => fn()) }
  function update() { publish(!connected ? 'offline' : pending ? 'syncing' : 'connected') }
  function invalidate(event = { conversation_id: null, kind: 'resume' }) {
    if (!active) return
    const epoch = generation
    for (const consumer of consumers) {
      pending++; update()
      Promise.resolve().then(() => active && epoch === generation && consumers.has(consumer) && consumer(event)).catch(() => {}).finally(() => {
        if (epoch === generation) { pending--; if (active) update() }
      })
    }
  }
  function start() {
    if (active) return
    active = true; generation++; pending = 0; publish('connecting')
    const lifetime = session.openRealtime(options => socketFactory({ ...options, autoConnect: false, reconnection: true }))
    connection = lifetime
    const socket = lifetime.socket
    let expired = false
    const current = () => active && connection === lifetime
    async function authorize() {
      if (!current() || authRetry) return
      authRetry = true; publish('connecting')
      try { await lifetime.refreshAuth(); if (current()) socket.connect() } catch { if (current()) update() }
    }
    socket.on('conversation_changed', event => {
      if (!current() || !['messages', 'read', 'receipts', 'reset', 'access', 'group', 'left', 'recall', 'edit', 'dating'].includes(event?.kind)
        || !(validProfileId(event.conversation_id) || (['access', 'dating'].includes(event.kind) && event.conversation_id === null))) return
      if (['left', 'group', 'dating'].includes(event.kind)) typingState.clear()
      invalidate(event)
    })
    for (const [name, typing] of [['user_typing', true], ['user_stop_typing', false]]) {
      socket.on(name, event => {
        if (!current() || !validProfileId(event?.conversation_id) || !validProfileId(event.user_id) ||
          typeof event.lease_id !== 'string' || event.lease_id.length > 50 || !event.lease_id ||
          !Number.isFinite(event.expires_in_ms) || event.expires_in_ms <= 0) return
        typingState.receive(event, typing)
      })
    }
    socket.on('connect', () => { if (current()) { expired = false; authRetry = false; connected = true; update(); invalidate() } })
    socket.on('session_expired', () => { if (current()) expired = true })
    socket.on('disconnect', reason => { if (current()) { connected = false; typingState.clear(); update(); if (expired && reason === 'io server disconnect') void authorize() } })
    socket.on('connect_error', error => {
      if (!current()) return
      connected = false; update()
      if (['TOKEN_EXPIRED', 'AUTH_INVALID'].includes(error.data?.code)) void authorize()
    })
    socket.connect()
  }
  return {
    getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) }, start,
    typing(id, value) {
      // Volatile events are dropped offline, never buffered/replayed after reconnect.
      if (active && connected && validProfileId(id)) connection?.socket.volatile.emit(value ? 'typing_start' : 'typing_stop', { conversation_id: id })
    },
    listenTyping: typingState.subscribe,
    typingUsers: typingState.users,
    listen(fn) { consumers.add(fn); return () => consumers.delete(fn) },
    resume: () => invalidate(),
    reconnect() { if (!active) return; authRetry = false; publish('connecting'); connection?.socket.connect(); invalidate() },
    dispose() { typingState.clear(); active = false; generation++; connected = false; connection?.close(); connection?.socket.removeAllListeners(); connection = null; publish('offline') },
  }
}
