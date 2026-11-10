export function createSavedStore(service) {
  let state = { revision: 0, changeVersion: 0, entries: {} }, active = true
  const listeners = new Set(), jobs = new Map()
  function publish(id, entry, changed = false) {
    if (!active) return
    state = { revision: state.revision + 1, changeVersion: state.changeVersion + Number(changed), entries: { ...state.entries, [id]: { ...entry, revision: state.revision + 1 } } }
    listeners.forEach(listener => listener())
  }
  function run(id, desired) {
    if (!active || jobs.has(id)) return jobs.get(id)?.promise || Promise.resolve()
    const checking = desired === undefined, previous = state.entries[id] || {}
    if (!checking && previous.uncertain) return Promise.resolve()
    const job = { controller: new AbortController() }; jobs.set(id, job)
    publish(id, { ...previous, busy: true, error: null })
    job.promise = (async () => {
      try {
        const saved = checking ? await service.check(id, job.controller.signal) : await service.set(id, desired, job.controller.signal)
        if (!active || job.controller.signal.aborted) return
        publish(id, { saved, busy: false, uncertain: false, error: null, unavailable: false }, previous.saved !== saved)
      } catch (error) {
        if (!active || job.controller.signal.aborted) return
        publish(id, { ...previous, busy: false, error, unavailable: error.status === 404,
          uncertain: error.status !== 404 && (checking || !error.status || error.status >= 500 || error.code === 'INVALID_RESPONSE') }, error.status === 404)
      } finally { if (jobs.get(id) === job) jobs.delete(id) }
    })()
    return job.promise
  }
  return {
    getSnapshot: () => state,
    subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener) },
    start: () => { active = true },
    observe(posts, revision) {
      for (const post of posts) {
        const entry = state.entries[post.post_id]
        if (typeof post.is_saved !== 'boolean' || entry?.busy || (entry && entry.revision > revision)) continue
        if (entry?.saved !== post.is_saved || entry?.uncertain || entry?.unavailable || entry?.error) {
          publish(post.post_id, { saved: post.is_saved, busy: false, uncertain: false, unavailable: false, error: null })
        }
      }
    },
    set: (id, desired) => run(id, desired),
    check: id => run(id),
    dispose: () => {
      jobs.forEach((job, id) => {
        job.controller.abort()
        publish(id, { ...state.entries[id], busy: false, uncertain: true })
      })
      active = false; jobs.clear()
    },
  }
}
