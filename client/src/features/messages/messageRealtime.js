import { createTypingState } from './typingState.js'
import { validProfileId } from '../../services/userProfilePath.js'
import { createPostReactionChannel } from '../reactions/postReactionChannel.js'

export function createMessageRealtime(session, socketFactory) {
  let state = { status: 'offline' }, active = false, connection = null, connected = false, pending = 0, authRetry = false, generation = 0
  const typingState = createTypingState()
  const postReactions = createPostReactionChannel()
  const listeners = new Set(), consumers = new Set(), notificationConsumers = new Set(), callConsumers = new Set()
  function publish(status) { state = { status }; listeners.forEach(fn => fn()) }
  function update() { publish(!connected ? 'offline' : pending ? 'syncing' : 'connected') }
  function invalidate(event = { conversation_id: null, kind: 'resume' }, targets = consumers) {
    if (!active) return
    const epoch = generation
    for (const consumer of targets) {
      pending++; update()
      Promise.resolve().then(() => active && epoch === generation && targets.has(consumer) && consumer(event)).catch(() => {}).finally(() => {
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
    const seenNotifications = new Set()
    async function authorize() {
      if (!current() || authRetry) return
      authRetry = true; publish('connecting')
      try { await lifetime.refreshAuth(); if (current()) socket.connect() } catch { if (current()) update() }
    }
    socket.on('conversation_changed', event => {
      if (!current() || !['messages', 'read', 'receipts', 'reset', 'access', 'group', 'left', 'recall', 'edit', 'dating'].includes(event?.kind)
        || !(validProfileId(event.conversation_id) || (['access', 'dating'].includes(event.kind) && event.conversation_id === null))) return
      if (['left', 'group', 'dating'].includes(event.kind)) typingState.clear()
      if (event.kind === 'access') postReactions.resume()
      invalidate(event)
    })
    socket.on('post_reactions_changed', event => { if (current()) postReactions.receive(event) })
    socket.on('notification:new', event => {
      if (!current() || !validProfileId(event?.notification_id)) return
      if (seenNotifications.has(event.notification_id)) return
      seenNotifications.add(event.notification_id)
      if (seenNotifications.size > 256) seenNotifications.delete(seenNotifications.values().next().value)
      invalidate({ kind: 'new', notification_id: event.notification_id }, notificationConsumers)
    })
    socket.on('notification_changed', event => {
      if (!current() || !['read', 'read_all', 'delete'].includes(event?.kind)
        || (event.kind !== 'read_all' && !validProfileId(event.notification_id))) return
      invalidate(event, notificationConsumers)
    })
    for (const [name, typing] of [['user_typing', true], ['user_stop_typing', false]]) {
      socket.on(name, event => {
        if (!current() || !validProfileId(event?.conversation_id) || !validProfileId(event.user_id) ||
          typeof event.lease_id !== 'string' || event.lease_id.length > 50 || !event.lease_id ||
          !Number.isFinite(event.expires_in_ms) || event.expires_in_ms <= 0) return
        typingState.receive(event, typing)
      })
    }
    const callEvents = ['incoming_call', 'call_answered', 'call_declined', 'call_ended', 'ice_candidate', 'sdp_offer', 'sdp_answer']
    for (const ev of callEvents) {
      socket.on(ev, data => {
        if (!current()) return
        for (const consumer of callConsumers) {
          try { consumer(ev, data) } catch (err) { console.error('Call consumer error:', err) }
        }
      })
    }
    socket.on('connect', () => {
      if (!current()) return
      expired = false
      authRetry = false
      connected = true
      postReactions.connect(socket)
      seenNotifications.clear()
      update()
      invalidate()
      invalidate({ kind: 'resume' }, notificationConsumers)
    })
    socket.on('session_expired', () => { if (current()) expired = true })
    socket.on('disconnect', reason => { if (current()) { connected = false; postReactions.disconnect(); typingState.clear(); update(); if (expired && reason === 'io server disconnect') void authorize() } })
    socket.on('connect_error', error => {
      if (!current()) return
      connected = false; postReactions.disconnect(); update()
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
    listenNotifications(fn) { notificationConsumers.add(fn); return () => notificationConsumers.delete(fn) },
    emitCall(name, payload) {
      if (active && connected && connection?.socket) {
        connection.socket.emit(name, payload)
      }
    },
    listenCall(fn) {
      callConsumers.add(fn)
      return () => callConsumers.delete(fn)
    },
    watchPost: postReactions.watch,
    resume: () => { invalidate(); invalidate({ kind: 'resume' }, notificationConsumers); postReactions.resume() },
    reconnect() { if (!active) return; authRetry = false; publish('connecting'); connection?.socket.connect(); invalidate(); invalidate({ kind: 'resume' }, notificationConsumers); postReactions.resume() },
    dispose() { postReactions.dispose(); typingState.clear(); callConsumers.clear(); active = false; generation++; connected = false; connection?.close(); connection?.socket.removeAllListeners(); connection = null; publish('offline') },
  }
}
