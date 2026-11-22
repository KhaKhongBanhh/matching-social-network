import { api } from '../../services/api.js'
import { ApiError } from '../../services/apiClient.js'
import { validProfileId } from '../../services/userProfilePath.js'
import { messagePath } from '../messages/messageService.js'

const invalid = () => new ApiError('Chưa xác nhận được dữ liệu Hẹn hò.', { code: 'INVALID_RESPONSE' })
const pathId = value => {
  if (!validProfileId(value)) throw invalid()
  return encodeURIComponent(value)
}
const request = (path, options = {}) => api.request('/v1/dating' + path, { auth: true, ...options })
const validUser = user => validProfileId(user?.user_id) && typeof user.full_name === 'string'
const directions = [null, 'LEFT', 'RIGHT', 'SUPER']

function parseProfile(profile) {
  if (!validProfileId(profile?.dating_profile_id) || !validUser(profile.user) ||
      !Number.isInteger(profile.age) || profile.age < 18 || !Array.isArray(profile.media) ||
      !profile.media.every(item => validProfileId(item?.media_id) && typeof item.url === 'string')) throw invalid()
  return profile
}

function parseOwnProfile(profile) {
  const own = parseProfile(profile)
  const p = own.preferences
  if (typeof own.is_active !== 'boolean' || !Number.isInteger(p?.min_age) ||
      !Number.isInteger(p?.max_age) || typeof p.preferred_gender !== 'string') throw invalid()
  return own
}

function parseMatch(match) {
  if (!validProfileId(match?.match_id) || !validUser(match.matched_user)) throw invalid()
  return match
}

function parseSwipe(result, targetId) {
  if (!directions.includes(result?.direction) || typeof result.is_match !== 'boolean' ||
      (result.is_match && parseMatch(result.match).matched_user.user_id !== targetId)) throw invalid()
  return result
}

function parseQuota(quota) {
  if (!Number.isInteger(quota?.limit) || quota.limit < 1 ||
      !Number.isInteger(quota.remaining) || quota.remaining < 0 || quota.remaining > quota.limit ||
      !Number.isFinite(Date.parse(quota.resets_at)) ||
      !Number.isInteger(quota.reset_in_ms) || quota.reset_in_ms < 1 || quota.reset_in_ms > 86_400_000) return null
  return quota
}

export const quotaFromError = error => error?.status === 429 ? parseQuota(error.errors?.super_like_quota) : null

function parseSwipeResponse(payload, targetId) {
  const result = parseSwipe(payload?.data, targetId)
  return { ...result, superLikeQuota: parseQuota(payload.meta?.super_like_quota) }
}

async function page(path, pageNumber, parse, signal) {
  const payload = await request(path, { query: { page: pageNumber, limit: 12 }, signal })
  if (!Array.isArray(payload?.data) || payload.meta?.current_page !== pageNumber ||
      typeof payload.meta.has_next !== 'boolean') throw invalid()
  return { items: payload.data.map(parse), hasNext: payload.meta.has_next }
}

export const uncertainWrite = error => !error?.status || error.status >= 500 || error.code === 'INVALID_RESPONSE'

export const dating = {
  async profile(signal) {
    try { return parseOwnProfile((await request('/profile', { signal })).data) }
    catch (error) { if (error.status === 404) return null; throw error }
  },
  async regions(signal) {
    const { data } = await request('/regions', { signal })
    if (!Array.isArray(data) || !data.every(region => /^\d{2}$/.test(region?.code) && typeof region.name === 'string')) throw invalid()
    return data
  },
  async saveProfile({ bio, active, files = [], regionCode }) {
    const body = new FormData()
    if (bio !== undefined) body.set('bio', bio.trim())
    if (active !== undefined) body.set('is_active', String(active))
    if (regionCode !== undefined) body.set('region_code', regionCode ?? '')
    for (const file of files) body.append('media', file)
    return parseOwnProfile((await request('/profile', { method: 'PUT', body })).data)
  },
  async savePreferences(body) {
    return (await request('/preferences', { method: 'PUT', body })).data
  },
  async deleteMedia(id) { await request('/profile/media/' + pathId(id), { method: 'DELETE' }) },
  async primaryMedia(id) { await request('/profile/media/' + pathId(id) + '/primary', { method: 'PUT' }) },
  media(id, signal) { return request('/media/' + pathId(id), { signal, responseType: 'blob' }) },
  async suggestions(signal) {
    const { data, meta } = await request('/suggestions', { signal })
    const superLikeQuota = parseQuota(meta?.super_like_quota)
    if (!Array.isArray(data)) throw invalid()
    return { items: data.map(parseProfile), hasNext: false, superLikeQuota }
  },
  likes: (number, signal) => page('/likes', number, parseProfile, signal),
  matches: (number, signal) => page('/matches', number, parseMatch, signal),
  async swipe(id, direction) {
    const payload = await request('/swipe', { method: 'POST', body: { swiped_id: id, direction } })
    const result = parseSwipeResponse(payload, id)
    if (result.direction !== direction) throw invalid()
    return result
  },
  async swipeStatus(id) {
    return parseSwipeResponse(await request('/swipe/' + pathId(id)), id)
  },
  async openChat(id) {
    const { data } = await request('/matches/' + pathId(id) + '/conversation', { method: 'POST' })
    const path = messagePath(data?.conversation_id)
    if (!path) throw invalid()
    return path
  },
  async unmatch(id) {
    const { data } = await request('/matches/' + pathId(id), { method: 'DELETE' })
    if (data?.match_id !== id || data.is_active !== false) throw invalid()
  },
}
