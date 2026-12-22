import { ApiError, createApiClient } from '../../services/apiClient.js'

const emptyIdentity = { account: null, user: null, profile: null }
const cancelled = () => new DOMException('Phiên đăng nhập đã thay đổi.', 'AbortError')
const isUnauthorized = error => error?.status === 401

/** Session state lives outside React: StrictMode mounts share one restoration.
 * Tokens never appear in snapshots, browser storage, URLs or logs.
 */
export function createAuthSession({
  baseUrl = '/api', fetchImpl = globalThis.fetch, timeoutMs = 15000,
  signedOut = { get: () => false, set: () => {} },
  runCookieTask = work => work(),
} = {}) {
  let accessToken = null
  let revocationToken = null
  let generation = 0
  let lifetime = new AbortController()
  let initialized = false
  let restorePromise = null
  let loginPromise = null
  let logoutPromise = null
  let refreshFlight = null
  let userRevision = 0
  let profileRevision = 0
  let cookieTail = Promise.resolve()
  let snapshot = { status: 'checking', ...emptyIdentity, error: null, notice: null }
  const listeners = new Set()
  const transport = createApiClient({ baseUrl, fetchImpl, timeoutMs, getAccessToken: () => accessToken })

  function publish(changes) {
    snapshot = { ...snapshot, ...changes }
    listeners.forEach(listener => listener())
  }

  function assertCurrent(epoch) {
    if (epoch !== generation) throw cancelled()
  }

  function nextGeneration() {
    generation += 1
    lifetime.abort()
    lifetime = new AbortController()
    return generation
  }

  function becomeGuest(notice = null) {
    nextGeneration()
    accessToken = null
    revocationToken = null
    publish({ status: 'guest', ...emptyIdentity, error: null, notice })
  }

  // Serialize cookie writes. Logout waits for any login/rotation response before
  // revoking the resulting token, even when its React result is already stale.
  function cookieTask(work) {
    const task = cookieTail.then(() => runCookieTask(work))
    cookieTail = task.catch(() => {})
    return task
  }

  function tokenFrom(payload) {
    const token = payload?.data?.access_token
    if (typeof token !== 'string' || !token) {
      throw new ApiError('Máy chủ chưa trả về phiên đăng nhập hợp lệ.', { code: 'INVALID_SESSION' })
    }
    revocationToken = token
    return token
  }

  function refresh(epoch) {
    assertCurrent(epoch)
    if (refreshFlight?.epoch === epoch) return refreshFlight.promise
    const flight = { epoch }
    flight.promise = (async () => {
      const token = await cookieTask(async () => tokenFrom(
        await transport.request('/v1/auth/refresh-token', { method: 'POST' }),
      ))
      assertCurrent(epoch)
      if (snapshot.status === 'authenticated') {
        // A different tab can change the shared cookie to another account.
        // Don't keep user A on screen while making requests with user B's token.
        const previousAccountId = snapshot.account.account_id
        const revision = userRevision
        const detailsRevision = profileRevision
        const identity = await loadIdentity(epoch, token)
        assertCurrent(epoch)
        if (identity.account.account_id !== previousAccountId) {
          throw new ApiError('Tài khoản trong trình duyệt đã thay đổi. Vui lòng đăng nhập lại.', {
            status: 401, code: 'ACCOUNT_CHANGED',
          })
        }
        // A slower /me used by refresh must not undo a just-confirmed profile edit.
        if (revision !== userRevision && identity.user?.user_id === snapshot.user?.user_id) identity.user = snapshot.user
        if (detailsRevision !== profileRevision && identity.user?.user_id === snapshot.user?.user_id) identity.profile = snapshot.profile
        accessToken = token
        publish(identity)
      } else accessToken = token
      return token
    })().finally(() => {
      if (refreshFlight === flight) refreshFlight = null
    })
    refreshFlight = flight
    return flight.promise
  }

  async function loadIdentity(epoch, token = accessToken) {
    const payload = await transport.request('/v1/account/me', {
      headers: { Authorization: `Bearer ${token}` }, signal: lifetime.signal,
    })
    assertCurrent(epoch)
    if (!payload?.data?.account?.account_id) {
      throw new ApiError('Không đọc được thông tin tài khoản từ máy chủ.', { code: 'INVALID_PROFILE' })
    }
    return { account: payload.data.account, user: payload.data.user ?? null, profile: payload.data.profile ?? null }
  }

  function restore({ retry = false } = {}) {
    if (restorePromise) return restorePromise
    if (loginPromise || logoutPromise) return loginPromise || logoutPromise
    if (initialized && !retry) return Promise.resolve()
    initialized = true
    if (signedOut.get()) {
      becomeGuest(snapshot.notice)
      return Promise.resolve()
    }
    const epoch = generation
    publish({ status: 'checking', ...emptyIdentity, error: null })
    restorePromise = (async () => {
      try {
        await refresh(epoch)
        const identity = await loadIdentity(epoch)
        assertCurrent(epoch)
        publish({ status: 'authenticated', ...identity, error: null, notice: null })
      } catch (error) {
        if (epoch !== generation) return
        if (isUnauthorized(error)) becomeGuest()
        else publish({ status: 'error', ...emptyIdentity, error })
      }
    })().finally(() => { restorePromise = null })
    return restorePromise
  }

  function startLogin(path, credentials) {
    if (loginPromise) return loginPromise
    if (logoutPromise || snapshot.status === 'checking') {
      return Promise.reject(new ApiError('Vui lòng đợi kiểm tra phiên hoàn tất.', { code: 'SESSION_BUSY' }))
    }
    const epoch = nextGeneration()
    accessToken = null
    publish({ status: 'authenticating', ...emptyIdentity, error: null, notice: null })
    loginPromise = (async () => {
      try {
        const token = await cookieTask(async () => tokenFrom(
          await transport.request(path, { method: 'POST', body: credentials }),
        ))
        assertCurrent(epoch)
        accessToken = token
        const identity = await loadIdentity(epoch)
        assertCurrent(epoch)
        signedOut.set(false)
        publish({ status: 'authenticated', ...identity, error: null, notice: null })
      } catch (error) {
        assertCurrent(epoch)
        accessToken = null
        publish({ status: 'guest', ...emptyIdentity, error: null })
        throw error
      }
    })().finally(() => { loginPromise = null })
    return loginPromise
  }

  async function request(path, options = {}) {
    if (!options.auth) return transport.request(path, options)
    const epoch = generation
    const signal = options.signal ? AbortSignal.any([lifetime.signal, options.signal]) : lifetime.signal
    const usedToken = accessToken
    if (!usedToken || snapshot.status !== 'authenticated') {
      throw new ApiError('Bạn cần đăng nhập để tiếp tục.', { status: 401, code: 'AUTH_REQUIRED' })
    }
    try {
      const response = await transport.request(path, { ...options, signal })
      assertCurrent(epoch)
      return response
    } catch (error) {
      assertCurrent(epoch)
      if (signal.aborted || !isUnauthorized(error)) throw error
      try {
        // Another simultaneous 401 may arrive after a successful rotation.
        if (refreshFlight?.epoch === epoch || accessToken === usedToken) await refresh(epoch)
        assertCurrent(epoch)
        signal.throwIfAborted()
        const method = (options.method || 'GET').toUpperCase()
        if (!['GET', 'HEAD'].includes(method)) {
          throw new ApiError('Phiên đã được làm mới. Vui lòng thực hiện lại thao tác.', { code: 'RETRY_REQUIRED' })
        }
        // Exactly one retry. Never replay writes or retry a 403/network failure.
        const response = await transport.request(path, { ...options, signal })
        assertCurrent(epoch)
        return response
      } catch (retryError) {
        assertCurrent(epoch)
        if (isUnauthorized(retryError)) becomeGuest(retryError.code === 'ACCOUNT_CHANGED'
          ? retryError.message : 'Phiên đã hết hạn. Vui lòng đăng nhập lại.')
        else if (!signal.aborted && retryError.code !== 'RETRY_REQUIRED') {
          publish({ status: 'error', ...emptyIdentity, error: retryError })
        }
        throw retryError
      }
    }
  }

  async function currentUserRequest(method, body, { signal } = {}) {
    const epoch = generation
    const accountId = snapshot.account?.account_id
    const userId = snapshot.user?.user_id
    const revision = userRevision
    if (!accountId || !userId || snapshot.status !== 'authenticated') {
      throw new ApiError('Tài khoản chưa có hồ sơ để chỉnh sửa.', { code: 'AUTH_REQUIRED', status: 401 })
    }
    const payload = await request('/v1/account/me', { method, body, signal, auth: true })
    assertCurrent(epoch)
    signal?.throwIfAborted()
    if (snapshot.status !== 'authenticated' || snapshot.account?.account_id !== accountId || snapshot.user?.user_id !== userId) throw cancelled()
    const user = method === 'GET' ? payload?.data?.user : payload?.data
    const fields = ['bio', 'location', 'website', 'date_of_birth', 'gender']
    if ((method === 'GET' && payload?.data?.account?.account_id !== accountId)
      || user?.user_id !== userId || typeof user?.full_name !== 'string'
      || fields.some(field => user[field] !== null && typeof user[field] !== 'string')) {
      throw new ApiError('Chưa xác nhận được thông tin hồ sơ từ máy chủ.', { code: 'INVALID_RESPONSE' })
    }
    if (method !== 'GET' || revision === userRevision) {
      userRevision += 1
      // Basic edits must not restore an old avatar/cover from a delayed PUT DTO.
      const changes = method === 'GET' ? user : Object.fromEntries(['full_name', ...fields]
        .filter(field => Object.hasOwn(body || {}, field)).map(field => [field, user[field]]))
      publish({ user: { ...snapshot.user, ...changes } })
    }
    return snapshot.user
  }

  async function updateUserMedia(kind, file, { signal } = {}) {
    if (!['avatar', 'cover'].includes(kind) || (file !== null && !(file instanceof Blob))) {
      throw new ApiError('Ảnh đã chọn không hợp lệ.', { status: 400 })
    }
    const epoch = generation, accountId = snapshot.account?.account_id, userId = snapshot.user?.user_id
    if (!accountId || !userId || snapshot.status !== 'authenticated') throw new ApiError('Bạn cần đăng nhập để đổi ảnh.', { status: 401, code: 'AUTH_REQUIRED' })
    let body
    if (file !== null) { body = new FormData(); body.set(kind, file, file.name || 'profile-image') }
    const payload = await request(`/v1/account/me/${kind}`, { method: file === null ? 'DELETE' : 'PUT', body, signal, auth: true })
    assertCurrent(epoch); signal?.throwIfAborted()
    if (snapshot.status !== 'authenticated' || snapshot.account?.account_id !== accountId || snapshot.user?.user_id !== userId) throw cancelled()
    const field = `${kind}_url`, value = payload?.data?.[field]
    const validUrl = typeof value === 'string' && new RegExp(`^/uploads/profiles/[a-f0-9]{64}/${kind}/[0-9]+-[a-f0-9]{16}\\.webp$`).test(value)
    if (payload?.data?.user_id !== userId || (file === null ? value !== null : !validUrl)) {
      throw new ApiError('Chưa xác nhận được ảnh đã lưu từ máy chủ.', { code: 'INVALID_RESPONSE' })
    }
    userRevision += 1
    publish({ user: { ...snapshot.user, [field]: value } })
    return snapshot.user
  }

  async function currentProfileRequest(method, body, { signal } = {}) {
    const epoch = generation, accountId = snapshot.account?.account_id, userId = snapshot.user?.user_id
    const revision = profileRevision
    if (!accountId || !userId || snapshot.status !== 'authenticated') throw new ApiError('Bạn cần đăng nhập để chỉnh sửa hồ sơ.', { status: 401, code: 'AUTH_REQUIRED' })
    const payload = await request(method === 'GET' ? '/v1/account/me' : '/v1/account/me/profile', { method, body, signal, auth: true })
    assertCurrent(epoch); signal?.throwIfAborted()
    if (snapshot.status !== 'authenticated' || snapshot.account?.account_id !== accountId || snapshot.user?.user_id !== userId) throw cancelled()
    const profile = method === 'GET' ? payload?.data?.profile : payload?.data
    const fields = ['phone_number', 'relationship_status', 'education', 'work', 'interests']
    const validIdentity = method === 'GET' ? payload?.data?.account?.account_id === accountId && payload?.data?.user?.user_id === userId : profile?.user_id === userId
    if (!validIdentity || !profile || fields.slice(0, 4).some(field => profile[field] !== null && typeof profile[field] !== 'string')
      || (profile.interests !== null && (!Array.isArray(profile.interests) || profile.interests.some(item => typeof item !== 'string')))
      || !['PUBLIC', 'FRIENDS', 'PRIVATE'].includes(profile.privacy_level)) {
      throw new ApiError('Chưa xác nhận được thông tin thêm từ máy chủ.', { code: 'INVALID_RESPONSE' })
    }
    if (method !== 'GET' || revision === profileRevision) {
      profileRevision += 1
      const keys = method === 'GET' ? [...fields, 'privacy_level'] : fields.filter(field => Object.hasOwn(body || {}, field))
      publish({ profile: { ...snapshot.profile, ...Object.fromEntries(keys.map(field => [field, profile[field]])) } })
    }
    return snapshot.profile
  }

  async function updatePrivacy(privacyLevel, { signal } = {}) {
    if (!['PUBLIC', 'FRIENDS', 'PRIVATE'].includes(privacyLevel)) throw new ApiError('Mức riêng tư không hợp lệ.', { status: 400 })
    const epoch = generation, accountId = snapshot.account?.account_id, userId = snapshot.user?.user_id
    if (!accountId || !userId || snapshot.status !== 'authenticated') throw new ApiError('Bạn cần đăng nhập để chỉnh sửa hồ sơ.', { status: 401 })
    const payload = await request('/v1/account/me/privacy', { method: 'PUT', body: { privacy_level: privacyLevel }, signal, auth: true })
    assertCurrent(epoch); signal?.throwIfAborted()
    if (snapshot.account?.account_id !== accountId || snapshot.user?.user_id !== userId) throw cancelled()
    if (payload?.data?.privacy_level !== privacyLevel) throw new ApiError('Chưa xác nhận được quyền riêng tư đã lưu.', { code: 'INVALID_RESPONSE' })
    profileRevision += 1
    publish({ profile: { ...snapshot.profile, privacy_level: privacyLevel } })
    return snapshot.profile
  }

  function logout() {
    if (logoutPromise) return logoutPromise
    const epoch = nextGeneration()
    signedOut.set(true) // Non-secret per-tab marker also blocks reload after offline logout.
    accessToken = null
    publish({ status: 'signing-out', ...emptyIdentity, error: null, notice: null })
    logoutPromise = (async () => {
      let notice = null
      try {
        await cookieTask(async () => {
          async function revoke() {
            if (!revocationToken) throw new ApiError('Không có access token để xác nhận đăng xuất.', { code: 'AUTH_REQUIRED' })
            await transport.request('/v1/auth/logout', {
              method: 'POST', headers: { Authorization: `Bearer ${revocationToken}` },
            })
          }
          try { await revoke() }
          catch (error) {
            if (!isUnauthorized(error)) throw error
            // Already inside the cookie queue: don't recursively acquire its lock.
            tokenFrom(await transport.request('/v1/auth/refresh-token', { method: 'POST' }))
            await revoke()
          }
        })
      } catch {
        notice = 'Đã thoát trên trình duyệt này. Máy chủ chưa xác nhận kết thúc phiên; các phiên khác có thể vẫn hoạt động. Hãy đăng nhập và đăng xuất lại khi kết nối ổn định.'
      } finally {
        if (epoch === generation) {
          revocationToken = null
          publish({ status: 'guest', ...emptyIdentity, error: null, notice })
        }
      }
    })().finally(() => { logoutPromise = null })
    return logoutPromise
  }

  // Tokens are passed only to the socket transport's auth callback, never to
  // React snapshots or a public token getter. The same refresh flight serves HTTP.
  function openRealtime(factory) {
    const epoch = generation
    let usedToken = null, closed = false
    const socket = factory({ auth: done => {
      if (closed || epoch !== generation || snapshot.status !== 'authenticated') return done({})
      usedToken = accessToken
      done({ token: usedToken })
    } })
    const stop = () => {
      if (closed) return
      closed = true; listeners.delete(observe); socket.disconnect()
    }
    const observe = () => { if (epoch !== generation || snapshot.status !== 'authenticated') stop() }
    listeners.add(observe)
    return { socket, close: stop,
      async refreshAuth() {
        if (closed) throw cancelled()
        try {
          assertCurrent(epoch)
          if (snapshot.status !== 'authenticated') throw cancelled()
          if (accessToken === usedToken) await refresh(epoch)
          assertCurrent(epoch)
          if (closed || snapshot.status !== 'authenticated') throw cancelled()
        } catch (error) {
          if (epoch === generation && !closed) {
            if (isUnauthorized(error)) becomeGuest()
            else publish({ status: 'error', ...emptyIdentity, error })
          }
          throw error
        }
      },
    }
  }

  return {
    getSnapshot: () => snapshot,
    subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener) },
    restore, logout, request, openRealtime,
    loginAdmin: credentials => startLogin('/v1/auth/admin/login', credentials),
    login: credentials => startLogin('/v1/auth/login', credentials),
    loginWithGoogle: credential => startLogin('/v1/auth/google', { credential }),
    updateUser: (changes, options) => currentUserRequest('PUT', changes, options),
    reloadUser: options => currentUserRequest('GET', undefined, options),
    updateProfile: (changes, options) => currentProfileRequest('PUT', changes, options),
    reloadProfile: options => currentProfileRequest('GET', undefined, options),
    updateUserMedia, updatePrivacy,
    dismissNotice: () => publish({ notice: null }),
  }
}
