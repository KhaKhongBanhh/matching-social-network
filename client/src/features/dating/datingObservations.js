// Only the tab's opaque slate cursors survive reload. Event bodies and
// delivery receipts live in memory, scoped to the mounted user's workspace.
export function createDatingSession(actorId) {
  const key = 'gan:dating:slates:v1'
  let state
  try { state = JSON.parse(sessionStorage.getItem(key)) } catch { /* storage unavailable */ }
  if (!state || state.actorId !== actorId || !(state.expires > Date.now()) ||
      !state.batches || typeof state.batches !== 'object') {
    state = { actorId, id: globalThis.crypto?.randomUUID?.(), batches: {} }
  }
  return {
    id: state.id,
    batch(view) { return state.batches[view] ?? null },
    setBatch(view, value) {
      state.batches[view] = value
      state.expires = Date.now() + 30 * 60_000
      try { sessionStorage.setItem(key, JSON.stringify(state)) } catch { /* in-memory fallback */ }
    },
  }
}

export function presentationFor(profile, surface, clock = null) {
  const detail = surface === 'INCOMING_LIKES_DETAIL'
  const id = detail ? profile?.detail_presentation_id : profile?.presentation_id
  if (typeof id !== 'string' || !id) return null
  return {
    key: (detail ? profile.detail_presentation_key : profile.presentation_key) || id,
    presentation_id: id, subject_id: profile.user.user_id, surface, clock,
  }
}

export function createObservationSender(send) {
  const pending = new Map()
  const completed = new Set()
  function finish(item) {
    pending.delete(item.key)
    completed.add(item.key)
    if (completed.size > 512) completed.delete(completed.values().next().value)
  }
  async function deliver(item) {
    if (item.sending || !pending.has(item.key)) return
    clearTimeout(item.timer)
    if (Date.now() >= item.expires) { finish(item); return }
    item.sending = true
    try {
      await send(item.body, item.controller.signal)
      if (!item.controller.signal.aborted) finish(item)
    } catch (failure) {
      if (item.controller.signal.aborted) return
      if (failure.status >= 400 && failure.status < 500 && ![408, 429].includes(failure.status)) {
        finish(item)
      } else {
        item.timer = setTimeout(() => deliver(item), item.delay)
        item.delay = Math.min(30_000, item.delay * 2)
      }
    } finally {
      item.sending = false
    }
  }
  return {
    record(eventType, presentation) {
      if (!presentation) return
      const { key: identity, clock, ...fields } = presentation
      const key = eventType + ':' + identity
      if (pending.has(key) || completed.has(key) || pending.size >= 128) return
      // The time anchor was stamped after token issuance, before the response
      // arrived. A local wall clock offset cannot invalidate the observation.
      const occurredAt = clock ? new Date(clock.serverAt + Math.max(0, performance.now() - clock.receivedAt)) : new Date()
      const item = {
        key, body: { event_type: eventType, ...fields, occurred_at: occurredAt.toISOString() },
        controller: new AbortController(), delay: 1000, expires: Date.now() + 5 * 60_000,
      }
      pending.set(key, item)
      void deliver(item)
    },
    retry() { for (const item of pending.values()) void deliver(item) },
    clear() {
      for (const item of pending.values()) {
        item.controller.abort()
        clearTimeout(item.timer)
      }
      pending.clear()
      completed.clear()
    },
  }
}

// Target the portrait/name region (or the entire incoming tile), so long bios
// and host dialogs that scroll don't change the denominator.
export function observeCardVisibility(node, onSeen) {
  if (!node || !globalThis.IntersectionObserver) return
  let intersects = false
  let timer
  let done = false
  const modalSelector = 'dialog[open],[aria-modal="true"]'
  function active() {
    return node.isConnected && intersects && document.visibilityState === 'visible' &&
      document.hasFocus() && [...document.querySelectorAll(modalSelector)]
        .every(modal => !modal.getClientRects().length || modal.contains(node))
  }
  function reconcile() {
    if (!active()) {
      clearTimeout(timer)
      timer = undefined
    } else if (!done && timer === undefined) {
      const armed = setTimeout(() => {
        for (const entry of observer.takeRecords()) update(entry)
        if (timer !== armed) return
        timer = undefined
        if (!active()) return
        stop()
        onSeen()
      }, 500)
      timer = armed
    }
  }
  function update(entry) {
    intersects = entry.isIntersecting && entry.intersectionRatio >= 0.5
    reconcile()
  }
  const observer = new IntersectionObserver(entries => entries.forEach(update), { threshold: [0, 0.5] })
  const modals = new MutationObserver(reconcile)
  function stop() {
    done = true
    clearTimeout(timer)
    observer.disconnect()
    modals.disconnect()
    document.removeEventListener('visibilitychange', reconcile)
    window.removeEventListener('focus', reconcile)
    window.removeEventListener('blur', pause)
    window.removeEventListener('pagehide', pause)
    window.removeEventListener('pageshow', reconcile)
  }
  function pause() {
    clearTimeout(timer)
    timer = undefined
  }
  observer.observe(node)
  modals.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'aria-modal'] })
  document.addEventListener('visibilitychange', reconcile)
  window.addEventListener('focus', reconcile)
  window.addEventListener('blur', pause)
  window.addEventListener('pagehide', pause)
  window.addEventListener('pageshow', reconcile)
  return stop
}
