export function createDirectConversationOpener(service, viewerId, targetId) {
  let active = true, controller = null, state = { opening: false, error: null }
  const listeners = new Set()
  const publish = changes => { state = { ...state, ...changes }; listeners.forEach(fn => fn()) }
  return {
    getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
    activate() { active = true },
    async open() {
      if (!active || controller) return null
      const job = new AbortController(); controller = job
      publish({ opening: true, error: null })
      const current = () => active && controller === job && !job.signal.aborted
      try {
        const path = await service.open(viewerId, targetId, job.signal)
        return current() ? path : null
      } catch (error) {
        if (current()) publish({ error: [400, 403, 404].includes(error.status) || error.code === 'RETRY_REQUIRED'
          ? error.message : 'Chưa mở được hội thoại. Bạn có thể thử lại; cuộc chat đã tạo sẽ được dùng lại.' })
        return null
      } finally { if (controller === job) { controller = null; if (active) publish({ opening: false }) } }
    },
    dispose() { active = false; controller?.abort(); controller = null; state = { opening: false, error: null } },
  }
}
