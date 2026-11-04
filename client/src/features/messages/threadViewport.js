export function createThreadViewport() {
  let state = { newCount: 0 }, before = null, incoming = 0
  const listeners = new Set()
  function publish(newCount) { if (newCount !== state.newCount) { state = { newCount }; listeners.forEach(fn => fn()) } }
  function capture(box) {
    const bounds = box.getBoundingClientRect()
    const row = [...box.querySelectorAll('[data-message-id]')].find(node => node.getBoundingClientRect().bottom > bounds.top)
    before = { top: box.scrollTop, bottom: box.scrollHeight - box.clientHeight - box.scrollTop < 60,
      id: row?.dataset.messageId, offset: row ? row.getBoundingClientRect().top - bounds.top : 0 }
    if (before.bottom) publish(0)
  }
  return {
    getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) }, capture,
    apply(box, readerState) {
      const delta = Math.max(0, readerState.incomingTotal - incoming); incoming = readerState.incomingTotal
      if (!before || ['first', 'own'].includes(readerState.kind) || (readerState.kind === 'incoming' && before.bottom)) {
        box.scrollTop = box.scrollHeight; publish(0)
      } else {
        const row = [...box.querySelectorAll('[data-message-id]')].find(node => node.dataset.messageId === before.id)
        box.scrollTop = row ? box.scrollTop + row.getBoundingClientRect().top - box.getBoundingClientRect().top - before.offset : before.top
        if (readerState.kind === 'incoming') publish(state.newCount + delta)
      }
      capture(box)
    },
    latest(box) { box.scrollTop = box.scrollHeight; publish(0); capture(box) },
  }
}
