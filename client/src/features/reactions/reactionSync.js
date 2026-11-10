// Coalesce hints per post; a response started before a local write or a newer
// hint cannot overwrite the confirmed choice. Errors wait for the next hint.
export function createReactionSync({ read, apply, unavailable, paused, exists, schedule = setTimeout, cancel = clearTimeout, delay = 60 }) {
  const jobs = new Map(), revisions = new Map(), dirty = new Set(), timers = new Map()
  let active = true
  const bump = id => revisions.set(id, (revisions.get(id) || 0) + 1)
  const clearTimer = id => { cancel(timers.get(id)); timers.delete(id) }
  function flush(id) {
    if (!active || !dirty.has(id) || jobs.has(id) || paused(id)) return jobs.get(id)?.promise || Promise.resolve(false)
    if (!exists(id)) { dirty.delete(id); clearTimer(id); return Promise.resolve(false) }
    clearTimer(id); dirty.delete(id)
    const job = { controller: new AbortController(), revision: revisions.get(id) }
    jobs.set(id, job)
    job.promise = (async () => {
      try {
        const result = await read(id, job.controller.signal)
        if (!active || job.controller.signal.aborted || jobs.get(id) !== job || !exists(id)) return false
        if (revisions.get(id) !== job.revision || paused(id)) { dirty.add(id); return false }
        apply(id, result)
        return true
      } catch (error) {
        if (active && !job.controller.signal.aborted && jobs.get(id) === job && exists(id)) {
          if (revisions.get(id) !== job.revision || paused(id)) dirty.add(id)
          else if ([401, 403, 404].includes(error.status)) unavailable(id)
        }
        return false
      } finally {
        if (jobs.get(id) === job) jobs.delete(id)
        if (active && dirty.has(id) && !paused(id)) queue(id)
      }
    })()
    return job.promise
  }
  function queue(id) {
    if (!active || timers.has(id) || paused(id) || jobs.has(id)) return
    timers.set(id, schedule(() => { timers.delete(id); void flush(id) }, delay))
  }
  return {
    start() { active = true },
    invalidate(id, event) {
      if (!active || !exists(id)) return
      bump(id)
      if (event?.kind === 'unavailable') {
        dirty.delete(id); clearTimer(id); jobs.get(id)?.controller.abort(); unavailable(id); return
      }
      dirty.add(id); queue(id)
    },
    pause(id) { bump(id); if (jobs.has(id)) { dirty.add(id); jobs.get(id).controller.abort() } clearTimer(id) },
    pauseAll() { for (const id of new Set([...jobs.keys(), ...timers.keys()])) this.pause(id) },
    flush(id) { return id ? flush(id) : Promise.all([...dirty].map(key => flush(key))) },
    dispose() { active = false; for (const job of jobs.values()) job.controller.abort(); for (const id of timers.keys()) clearTimer(id); jobs.clear(); revisions.clear(); dirty.clear() },
  }
}
