const emptyDraft = () => ({ content: '', visibility: 'PUBLIC', files: [], music: null, sending: false, publicationError: null, needsCheck: false, checked: false, published: null })

export const uncertainWrite = error => error?.code !== 'RETRY_REQUIRED'
  && (error?.status === 0 || ['NETWORK_ERROR', 'TIMEOUT', 'INVALID_RESPONSE'].includes(error?.code))

export function createPostDraft() {
  let state = emptyDraft()
  let pending = null
  const listeners = new Set()
  function publish(changes) {
    state = { ...state, ...changes }
    listeners.forEach(listener => listener())
  }

  function submit(values, send) {
    if (pending) return pending.promise
    if (state.needsCheck) return Promise.reject(new Error('Hãy kiểm tra bài đã đăng trước khi gửi lại.'))
    const controller = new AbortController()
    const job = { controller, promise: null }
    pending = job
    job.promise = (async () => {
      try {
        const post = await send(values, { signal: controller.signal })
        if (controller.signal.aborted) throw new DOMException('Phiên đăng nhập đã thay đổi.', 'AbortError')
        publish({ ...emptyDraft(), sending: true, published: post })
        return post
      } catch (error) {
        if (!controller.signal.aborted) publish({ publicationError: error, needsCheck: uncertainWrite(error) || error.status >= 500 })
        throw error
      } finally {
        if (pending === job) {
          pending = null
          publish({ sending: false })
        }
      }
    })()
    if (pending === job) publish({ sending: true, publicationError: null, checked: false })
    return job.promise
  }

  return {
    getSnapshot: () => state,
    subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener) },
    set: changes => { if (!state.sending && !state.needsCheck) publish({ ...changes, publicationError: null }) },
    submit,
    markChecked: () => { if (state.needsCheck) publish({ checked: true }) },
    allowRetry: () => { if (state.checked) publish({ publicationError: null, needsCheck: false, checked: false }) },
    discardChecked: () => { if (state.checked) publish(emptyDraft()) },
    reset: () => {
      pending?.controller.abort()
      pending = null
      publish(emptyDraft())
    },
  }
}

/** Drafts and active submissions stay in memory for the current account. */
export function createDraftRegistry() {
  const entries = new Map()
  function forUser(userId) {
    if (!entries.has(userId)) entries.set(userId, createPostDraft())
    return entries.get(userId)
  }
  return {
    forUser,
    observeSession: snapshot => {
      if (['guest', 'signing-out', 'authenticating'].includes(snapshot.status)) {
        entries.forEach(entry => entry.reset())
        entries.clear()
      }
    },
  }
}
