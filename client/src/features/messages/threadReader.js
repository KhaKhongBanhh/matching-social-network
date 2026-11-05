// The forward cursor comes only from server reads, never from a confirmed POST.
// One operation at a time: realtime invalidations queue behind initial/older reads.
export function createThreadReader(service, id) {
  let state = { status: 'idle', items: [], detail: null, next: null, loadingMore: false, syncing: false,
    error: null, moreError: null, syncError: null, kind: 'first', version: 0, incomingTotal: 0 }
  let active = false, controller = null, operation = null, dirty = false, after = null, serverItems = [], epoch = 0, rebases = 0, detailController = null
  const confirmed = new Map(), listeners = new Set(), recalled = new Set()
  const publish = changes => { state = { ...state, ...changes }; listeners.forEach(fn => fn()) }
  function data(kind, changes = {}) {
    const redact = row => {
      if (row.is_deleted) recalled.add(row.message_id)
      return recalled.has(row.message_id) ? { ...row, is_deleted: true, content: null, attachments: [] } : row
    }
    serverItems = serverItems.map(redact)
    for (const [key, row] of confirmed) confirmed.set(key, redact(row))
    const items = [...serverItems], known = new Set(items.map(row => row.message_id))
    for (const [key, row] of confirmed) {
      if (known.has(key)) { confirmed.delete(key); continue }
      const index = items.findIndex(item => Date.parse(item.created_at) > Date.parse(row.created_at))
      items.splice(index === -1 ? items.length : index, 0, row)
    }
    publish({ items, kind, version: state.version + 1, ...changes })
  }
  function unavailable(error) {
    serverItems = []; confirmed.clear(); after = null
    data('first', { status: 'error', detail: null, next: null, error, loadingMore: false, syncing: false })
  }
  function run(work) {
    const job = new AbortController(), token = epoch
    controller = job
    const current = () => active && token === epoch && controller === job && !job.signal.aborted
    const task = Promise.resolve().then(() => work(job.signal, current)).finally(() => {
      if (operation === task) { operation = null; controller = null; if (dirty && active && state.status === 'ready') void drain() }
    })
    operation = task
    return task
  }
  async function firstPage(signal, current) {
    const [page, detail] = await Promise.all([service.history(id, null, signal), service.detail(id, signal)])
    if (!current()) return
    serverItems = page.items; confirmed.clear(); after = serverItems.at(-1)?.message_id || null
    data('first', { status: 'ready', detail, next: page.next, error: null, moreError: null, syncError: null, loadingMore: false })
  }
  async function refreshMetadata() {
    if (!active) return
    detailController?.abort()
    const job = new AbortController(), token = epoch
    detailController = job
    try {
      const detail = await service.detail(id, job.signal)
      if (active && token === epoch && detailController === job && !job.signal.aborted) publish({ detail })
    } catch (error) {
      if (active && token === epoch && detailController === job && !job.signal.aborted) {
        if (error.status === 404) { epoch++; controller?.abort(); dirty = false; unavailable(error) }
        else publish({ syncError: error })
      }
    } finally { if (detailController === job) detailController = null }
  }
  function refresh() {
    if (!active) return Promise.resolve()
    epoch++; controller?.abort(); detailController?.abort(); dirty = false; serverItems = []; confirmed.clear(); after = null; rebases = 0
    data('first', { status: 'loading', detail: null, next: null, error: null, moreError: null, syncError: null, syncing: false, loadingMore: false })
    return run(async (signal, current) => {
      try { await firstPage(signal, current); if (current()) dirty = true }
      catch (error) { if (current()) unavailable(error) }
    })
  }
  const recallKey = () => state.items.filter(row => !row.is_deleted).map(row => row.message_id).join(',')
  async function reconcileRecalls(signal, current) {
    if (service.recalled) {
      const ids = state.items.filter(row => !row.is_deleted).map(row => row.message_id), changed = []
      for (let index = 0; index < ids.length; index += 50) {
        const rows = await service.recalled(id, ids.slice(index, index + 50), signal)
        if (!current()) return null
        changed.push(...rows)
      }
      if (changed.some(key => !recalled.has(key))) {
        changed.forEach(key => recalled.add(key)); data('changed')
      }
    }
    return recallKey()
  }
  function drain() {
    if (!active || state.status !== 'ready' || !dirty) return Promise.resolve()
    if (operation) return operation.then(drain)
    return run(async (signal, current) => {
      publish({ syncing: true, syncError: null })
      try {
        do {
          dirty = false
          const checkedRecalls = await reconcileRecalls(signal, current)
          if (!current()) return
          let more
          do {
            const page = await service.newer(id, after, signal)
            if (!current()) return
            rebases = 0
            const known = new Set(serverItems.map(row => row.message_id))
            const fresh = page.items.filter(row => !known.has(row.message_id))
            const displayed = new Set(state.items.map(row => row.message_id))
            serverItems = [...serverItems, ...fresh]; after = page.after || after
            if (fresh.length) data('incoming', { incomingTotal: state.incomingTotal + fresh.filter(row => !displayed.has(row.message_id)).length })
            more = page.more
          } while (more && current())
          if (recallKey() !== checkedRecalls) await reconcileRecalls(signal, current)

        } while (dirty && current())
      } catch (error) {
        if (!current()) return
        if (error.status === 400 && rebases < 1) {
          rebases++
          try { await firstPage(signal, current); if (current()) dirty = true }
          catch (readError) { if (current()) unavailable(readError) }
        } else if (error.status === 404) unavailable(error)
        else publish({ syncError: error }) // A block stops live updates; historical access is unchanged.
      } finally { if (current()) publish({ syncing: false }) }
    })
  }
  return {
    getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
    start() { active = true; return refresh() }, refresh, refreshMetadata,
    sync() { dirty = true; return drain() },
    more() {
      if (!active || operation || state.next === null || state.status !== 'ready') return Promise.resolve()
      const cursor = state.next
      publish({ loadingMore: true, moreError: null })
      return run(async (signal, current) => {
        try {
          const page = await service.history(id, cursor, signal)
          if (!current()) return
          const known = new Set(serverItems.map(row => row.message_id))
          serverItems = [...page.items.filter(row => !known.has(row.message_id)), ...serverItems]
          data('older', { next: page.next, loadingMore: false })
          dirty = true // Reconcile recalls committed while this old page loaded.
        } catch (error) {
          if (!current()) return
          if ([403, 404].includes(error.status)) unavailable(error)
          else publish({ loadingMore: false, moreError: error })
        }
      })
    },
    mergeConfirmed(row) { if (!active || state.status !== 'ready') return; confirmed.set(row.message_id, row); data('own') },
    mergeRecalled(ids) {
      if (!active || state.status !== 'ready') return
      ids.forEach(key => recalled.add(key)); data('changed')
    },
    dispose() { active = false; detailController?.abort(); detailController = null; epoch++; dirty = false; controller?.abort(); controller = null; operation = null },
  }
}
