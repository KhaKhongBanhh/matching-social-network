import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/useAuth.js'

export function useResource(path, query = {}, revision = 0, responseType = 'json') {
  const { request, account } = useAuth()
  const params = JSON.stringify(query)
  const key = JSON.stringify([path, params, revision, account?.account_id])
  const [attempt, retry] = useState(0)
  const [result, setResult] = useState(null)
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    const signal = controller.signal
    let url
    request('/v1/' + path, { auth: true, query: JSON.parse(params), signal, responseType }).then(payload => {
      if (signal.aborted) return
      if (responseType === 'blob') url = URL.createObjectURL(payload)
      setResult({ key, attempt, data: url || payload.data, meta: payload.meta })
    }).catch(error => {
      if (!signal.aborted) setResult({ key, attempt, error })
    })
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url) }
  }, [path, params, key, attempt, request, responseType])
  return { ...(result?.key === key && result.attempt === attempt ? result : { loading: !!path }),
    retry: () => retry(n => n + 1) }
}

export function useSubmit() {
  const { request } = useAuth()
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  async function submit(path, body, done, auth = true) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError(null)
    try {
      const result = await request('/v1/' + path, { method: 'POST', body, auth })
      done(result)
    } catch (err) {
      if (err.name !== 'AbortError') setError(err)
    } finally { setBusy(false); lock.current = false }
  }
  return { submit, busy, error, reset: () => setError(null) }
}
