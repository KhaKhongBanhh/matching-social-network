const eventName = 'gan-matching-interests-changed'
// BroadcastChannel excludes only the sending channel object, so a second
// channel in this document would otherwise receive its own notification.
const tab = Math.random().toString(36).slice(2)

function openChannel() {
  try {
    return typeof BroadcastChannel === 'function' ? new BroadcastChannel(eventName) : null
  } catch {
    return null
  }
}

export function notifyMatchingInterestChange({ local = true } = {}) {
  if (typeof window === 'undefined') return
  if (local) window.dispatchEvent(new Event(eventName))
  const channel = openChannel()
  channel?.postMessage(tab)
  channel?.close()
}

export function listenForMatchingInterestChanges(listener) {
  window.addEventListener(eventName, listener)
  const channel = openChannel()
  channel?.addEventListener('message', event => { if (event.data !== tab) listener() })
  return () => {
    window.removeEventListener(eventName, listener)
    channel?.close()
  }
}
