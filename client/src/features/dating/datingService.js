import { api } from '../../services/api.js'
import { ApiError } from '../../services/apiClient.js'
import { validProfileId } from '../../services/userProfilePath.js'
import { messagePath } from '../messages/messageService.js'
import { addDatingFields, parseDatingCatalog } from './datingCatalog.js'
import { parseSuggestionBatch } from './datingMatchReasons.js'
import { notifyMatchingInterestChange } from '../settings/matchingInterestChanges.js'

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
      !profile.media.every(item => validProfileId(item?.media_id) && typeof item.url === 'string') ||
      (profile.dating_goal != null && typeof profile.dating_goal !== 'string') ||
      (profile.interest_tags !== undefined && (!Array.isArray(profile.interest_tags) ||
        profile.interest_tags.some(tag => typeof tag !== 'string')))) throw invalid()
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
      (result.swipe_id !== undefined && !validProfileId(result.swipe_id)) ||
      (result.undo_key !== undefined && (typeof result.undo_key !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(result.undo_key))) ||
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

const sessionHeaders = sessionId => sessionId ? { 'X-Matching-Session': sessionId } : undefined
function presentationClock(meta) {
  const serverAt = Date.parse(meta?.presentation_server_time)
  return Number.isFinite(serverAt) ? { serverAt, receivedAt: performance.now() } : null
}

async function page(path, pageNumber, parse, signal, batch, sessionId) {
  const payload = await request(path, { query: { page: pageNumber, limit: 12, batch }, headers: sessionHeaders(sessionId), signal })
  if (!Array.isArray(payload?.data) || payload.meta?.current_page !== pageNumber ||
      typeof payload.meta.has_next !== 'boolean') throw invalid()
  return { items: payload.data.map(parse), hasNext: payload.meta.has_next,
    ...parseSuggestionBatch(payload.meta), clock: presentationClock(payload.meta) }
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
  async catalog(signal) {
    const { data, meta } = await request('/catalog', { signal })
    return { ...parseDatingCatalog(data), offerBioGeminiConsent: meta?.offer_bio_gemini_consent === true }
  },
  async saveProfile({ bio, active, files = [], regionCode, datingGoal, interestTags, bioGeminiConsent }) {
    const body = new FormData()
    if (bio !== undefined) body.set('bio', bio.trim())
    if (active !== undefined) body.set('is_active', String(active))
    if (regionCode !== undefined) body.set('region_code', regionCode ?? '')
    if (bioGeminiConsent !== undefined) body.set('bio_gemini_consent', String(bioGeminiConsent))
    addDatingFields(body, { datingGoal, interestTags })
    for (const file of files) body.append('media', file)
    const profile = parseOwnProfile((await request('/profile', { method: 'PUT', body })).data)
    notifyMatchingInterestChange()
    return profile
  },
  async savePreferences(body) {
    return (await request('/preferences', { method: 'PUT', body })).data
  },
  async deleteMedia(id) { await request('/profile/media/' + pathId(id), { method: 'DELETE' }) },
  async primaryMedia(id) { await request('/profile/media/' + pathId(id) + '/primary', { method: 'PUT' }) },
  media(id, signal) { return request('/media/' + pathId(id), { signal, responseType: 'blob' }) },
  async suggestions(signal, batch, sessionId) {
    const { data, meta } = await request('/suggestions', { query: { batch }, headers: sessionHeaders(sessionId), signal })
    const superLikeQuota = parseQuota(meta?.super_like_quota)
    if (!Array.isArray(data)) throw invalid()
    const aiStatus = meta?.matching_ai_status
    const matchingAiStatus = ['applied', 'default', 'pending'].includes(aiStatus) ? aiStatus : null
    return { items: data.map(parseProfile), hasNext: false, superLikeQuota, matchingAiStatus,
      matchingAiMethod: meta?.matching_ai_method,
      ...parseSuggestionBatch(meta), clock: presentationClock(meta) }
  },
  likes: (number, signal, batch, sessionId) => page('/likes', number, parseProfile, signal, batch, sessionId),
  matches: (number, signal) => page('/matches', number, parseMatch, signal),
  async matchCount(signal) {
    try {
      const count = (await request('/matches', { query: { page: 1, limit: 1 }, signal }))?.meta?.total_items
      if (!Number.isSafeInteger(count) || count < 0) throw invalid()
      return count
    } catch (error) {
      if (error.status === 403 || error.status === 404) return 0
      throw error
    }
  },
  observe: (body, signal) => request('/events', { method: 'POST', body, signal }),
  async swipe(id, direction, presentation) {
    const attribution = presentation ? { presentation_id: presentation.presentation_id, surface: presentation.surface } : {}
    const payload = await request('/swipe', { method: 'POST', body: { swiped_id: id, direction, ...attribution } })
    const result = parseSwipeResponse(payload, id)
    if (result.direction !== direction) throw invalid()
    return result
  },
  async swipeStatus(id) {
    return parseSwipeResponse(await request('/swipe/' + pathId(id)), id)
  },
  async undoSkip({ id, swipeId, key }) {
    const { data } = await request('/swipe/' + pathId(id) + '/undo', {
      method: 'POST', body: { swipe_id: swipeId, undo_key: key },
    })
    if (data?.swipe_id !== swipeId) throw invalid()
    if (data.profile === null) return null
    const profile = parseProfile(data.profile)
    if (profile.user.user_id !== id) throw invalid()
    return profile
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
