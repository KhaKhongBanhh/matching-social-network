// Each mounted inbox/thread owns its requests. A new first page supersedes older reads.
export function createInboxReader(readPage, keyOf, prepend = false) {
  let state = { status: 'idle', items: [], next: null, batch: null, detail: null, error: null, moreError: null, loadingMore: false }
  let active = true, controller = null, pages = 0, dirty = false
  const listeners = new Set()
  function publish(changes) {
    state = { ...state, ...changes }
    listeners.forEach(listener => listener())
  }
  async function load(more = false) {
    if (!active || (more && (controller || state.next === null))) return
    controller?.abort()
    const job = new AbortController(), token = more ? state.next : null
    controller = job
    if (more) publish({ loadingMore: true, moreError: null })
    else publish({ status: 'loading', items: [], detail: null, batch: null, next: null, error: null, moreError: null, loadingMore: false })
    try {
      const result = await readPage(token, job.signal)
      if (!active || controller !== job || job.signal.aborted) return
      const known = new Set(state.items.map(keyOf))
      const fresh = result.items.filter(item => {
        const id = keyOf(item)
        if (known.has(id)) return false
        known.add(id)
        return true
      })
      publish({ status: 'ready', items: prepend ? [...fresh, ...state.items] : [...state.items, ...fresh],
        detail: result.detail ?? state.detail, next: result.next, batch: fresh, loadingMore: false })
      pages = more ? pages + 1 : 1
    } catch (error) {
      if (!active || controller !== job || job.signal.aborted) return
      if (!more || [403, 404].includes(error.status)) publish({ status: 'error', items: [], detail: null, batch: null, next: null, loadingMore: false, error })
      else publish({ loadingMore: false, moreError: error })
    } finally { if (controller === job) { controller = null; if (dirty && active) void synchronize() } }
  }
  async function synchronize() {
    if (!active) return
    dirty = true
    if (controller || state.status !== 'ready') return
    dirty = false
    const job = new AbortController(); controller = job
    publish({ syncing: true, syncError: null })
    try {
      let token = null, result, items = []
      for (let index = 0; index < Math.max(pages, 1); index++) {
        result = await readPage(token, job.signal)
        items.push(...result.items); token = result.next
        if (token === null) break
      }
      if (!active || controller !== job || job.signal.aborted) return
      const known = new Set()
      items = items.filter(row => { const key = keyOf(row); if (known.has(key)) return false; known.add(key); return true })
      publish({ items, next: result.next, syncing: false })
    } catch (error) {
      if (active && controller === job && !job.signal.aborted) publish({ syncing: false, syncError: error })
    } finally { if (controller === job) { controller = null; if (dirty && active) void synchronize() } }
  }
  return { subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) }, getSnapshot: () => state,
    mergeConfirmed(item) {
      if (!active || state.status !== 'ready') return
      const items = [...state.items]
      const existing = items.findIndex(row => keyOf(row) === keyOf(item))
      if (existing !== -1) items[existing] = item
      else {
        const after = items.findIndex(row => Date.parse(row.created_at) > Date.parse(item.created_at))
        items.splice(after === -1 ? items.length : after, 0, item)
      }
      publish({ items })
    },
    synchronize, start: () => { active = true; return load() }, refresh: () => load(), more: () => load(true),
    dispose: () => { active = false; controller?.abort(); controller = null } }
}
