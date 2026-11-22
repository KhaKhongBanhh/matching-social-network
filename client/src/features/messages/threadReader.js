// The forward cursor comes only from server reads, never from a confirmed POST.
// One operation at a time: realtime invalidations queue behind initial/older reads.
export function createThreadReader(service, id) {
  let state = { status: 'idle', items: [], detail: null, next: null, loadingMore: false, syncing: false,
    error: null, moreError: null, syncError: null, kind: 'first', version: 0, incomingTotal: 0 }
  let active = false, controller = null, operation = null, dirty = false, after = null, serverItems = [], epoch = 0, rebases = 0, detailController = null
  const confirmed = new Map(), listeners = new Set(), recalled = new Set(), revisions = new Map()
  const revision = row => row?.edit_version ?? 0
  const publish = changes => { state = { ...state, ...changes }; listeners.forEach(fn => fn()) }
  function remember(row) {
    const key = row.message_id
    if (row.is_deleted) {
      const changed = !recalled.has(key)
      recalled.add(key); revisions.delete(key)
      return changed
    }
    if (recalled.has(key) || revision(row) <= revision(revisions.get(key))) return false
    revisions.set(key, row)
    return true
  }
  function data(kind, changes = {}) {
    serverItems.forEach(remember)
    confirmed.forEach(remember)
    const canonical = row => {
      if (recalled.has(row.message_id)) return { ...row, is_deleted: true, content: null, attachments: [], edited_at: null }
      return revisions.get(row.message_id) || row
    }
    serverItems = serverItems.map(canonical)
    for (const [key, row] of confirmed) confirmed.set(key, canonical(row))
    const items = [...serverItems], known = new Set(items.map(row => row.message_id))
    for (const [key, row] of confirmed) {
      if (known.has(key)) { confirmed.delete(key); continue }
      const index = items.findIndex(item => Date.parse(item.created_at) > Date.parse(row.created_at))
      items.splice(index === -1 ? items.length : index, 0, row)
    }
    publish({ items, kind, version: state.version + 1, ...changes })
  }
  function unavailable(error) {
    serverItems = []; confirmed.clear(); revisions.clear(); after = null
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
    const currentDetail = state.detail?.dating_read_only ? { ...detail, dating_read_only: true } : detail
    data('first', { status: 'ready', detail: currentDetail, next: page.next, error: null, moreError: null, syncError: null, loadingMore: false })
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
  const loadedKey = () => state.items.filter(row => !row.is_deleted).map(row => row.message_id).join(',')
  async function reconcileLoaded(signal, current) {
    if (service.states || service.recalled) {
      const loaded = state.items.filter(row => !row.is_deleted)
      const changes = []
      for (let index = 0; index < loaded.length; index += 50) {
        const batch = loaded.slice(index, index + 50), ids = batch.map(row => row.message_id)
        const rows = service.states ? await service.states(id, ids, signal, batch.map(revision))
          : (await service.recalled(id, ids, signal)).map(key => ({ message_id: key, is_deleted: true }))
        if (!current()) return null
        changes.push(...rows)
      }
      let changed = false
      for (const row of changes) if (remember(row)) changed = true
      if (changed) data('changed')
    }
    return loadedKey()
  }
  function drain() {
    if (!active || state.status !== 'ready' || !dirty) return Promise.resolve()
    if (operation) return operation.then(drain)
    return run(async (signal, current) => {
      publish({ syncing: true, syncError: null })
      try {
        do {
          dirty = false
          const checked = await reconcileLoaded(signal, current)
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
          if (loadedKey() !== checked) await reconcileLoaded(signal, current)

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
          dirty = true // Reconcile mutations committed while this old page loaded.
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
      ids.forEach(key => remember({ message_id: key, is_deleted: true })); data('changed')
    },
    mergeEdited(row) { if (active && state.status === 'ready' && remember(row)) data('changed') },
    dispose() { active = false; detailController?.abort(); detailController = null; epoch++; dirty = false; controller?.abort(); controller = null; operation = null },
  }
}
