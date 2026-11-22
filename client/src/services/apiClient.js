/** Shared transport. Feature services own endpoints and UI owns loading state.
 * Returns the complete server payload so pagination/meta is not discarded.
 * No automatic refresh/retry of mutations: session handling belongs to auth.
 */
export class ApiError extends Error {
  constructor(message, { status = 0, errors = null, code = 'API_ERROR' } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
    this.code = code
  }
}

export function createApiClient({ baseUrl = '/api', getAccessToken = () => null, fetchImpl = globalThis.fetch, timeoutMs = 15000 } = {}) {
  const base = baseUrl.replace(/\/+$/, '')
  if (!base || !(/^\/(?!\/)/.test(base) || /^https?:\/\//.test(base))) {
    throw new TypeError('API base URL must be a relative path or an HTTP(S) URL')
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new TypeError('Timeout must be positive')

  async function request(path, { method = 'GET', body, query, headers, signal, auth = false, responseType = 'json' } = {}) {
    // Disallow absolute paths/URLs escaping the configured API origin.
    const decodedPath = decodeURIComponent(path)
    if (!/^\/(?!\/)/.test(decodedPath) || decodedPath.includes('..') || decodedPath.includes('\\') || decodedPath.includes('#')) {
      throw new TypeError('Endpoint must start with a single / and cannot contain traversal or fragments')
    }
    const requestHeaders = new Headers(headers)
    requestHeaders.set('Accept', 'application/json')
    if (auth) {
      const token = getAccessToken()
      if (!token) throw new ApiError('Bạn cần đăng nhập để tiếp tục.', { status: 401, code: 'AUTH_REQUIRED' })
      requestHeaders.set('Authorization', `Bearer ${token}`)
    }
    const isForm = body instanceof FormData
    if (body !== undefined && !isForm) requestHeaders.set('Content-Type', 'application/json')
    if (isForm) requestHeaders.delete('Content-Type') // Browser supplies multipart boundary.
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(query || {})) {
      if (value !== null && value !== undefined) params.set(key, String(value))
    }
    const url = `${base}${path}${params.size ? `${path.includes('?') ? '&' : '?'}${params}` : ''}`
    const controller = new AbortController()
    const abort = () => controller.abort(signal?.reason)
    if (signal?.aborted) abort()
    else signal?.addEventListener('abort', abort, { once: true })
    let timedOut = false
    const timer = setTimeout(() => { timedOut = true; controller.abort() }, timeoutMs)
    try {
      const response = await fetchImpl(url, {
        method, headers: requestHeaders, credentials: 'include', signal: controller.signal,
        body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      })
      if (response.ok && responseType === 'blob') return await response.blob()
      const text = await response.text()
      let payload = null
      if (text) {
        try { payload = JSON.parse(text) }
        catch {
          throw new ApiError('Máy chủ trả về dữ liệu không hợp lệ. Hãy kiểm tra địa chỉ API.', { status: response.status, code: 'INVALID_RESPONSE' })
        }
      }
      if (!response.ok || payload?.success === false) {
        throw new ApiError(payload?.message || `Yêu cầu thất bại (${response.status}).`, {
          status: response.status, errors: payload?.errors, code: 'HTTP_ERROR',
        })
      }
      return payload
    } catch (error) {
      if (error instanceof ApiError) throw error
      if (signal?.aborted) throw signal.reason || new DOMException('Đã hủy yêu cầu.', 'AbortError')
      if (timedOut) throw new ApiError('Yêu cầu quá thời gian chờ. Vui lòng thử lại.', { code: 'TIMEOUT' })
      throw new ApiError('Không kết nối được máy chủ. Vui lòng thử lại sau.', { code: 'NETWORK_ERROR' })
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
    }
  }
  return { request }
}
