import { ApiError } from '../../services/apiClient.js'
import { validProfileId } from '../../services/userProfilePath.js'
import { parseRelationship } from '../friends/friendsService.js'

const nullableText = value => value === null || typeof value === 'string'
const detailFields = ['date_of_birth', 'gender', 'cover_url', 'location', 'website']
const extraFields = ['relationship_status', 'education', 'work']
const invalid = () => new ApiError('Không đọc được hồ sơ thành viên từ máy chủ.', { code: 'INVALID_RESPONSE' })

export function parseUserProfile(data, targetId) {
  const details = data?.visibility?.can_view_details, bio = data?.visibility?.can_view_bio
  if (!data || data.user_id !== targetId || typeof data.full_name !== 'string' || !nullableText(data.username) || !nullableText(data.avatar_url)
    || typeof details !== 'boolean' || typeof bio !== 'boolean' || (details && !bio)) throw invalid()
  const relationship = parseRelationship(data.relationship)
  if (relationship.status === 'BLOCKED') throw invalid()
  const result = { user_id: data.user_id, full_name: data.full_name, username: data.username, avatar_url: data.avatar_url,
    visibility: { can_view_details: details, can_view_bio: bio }, relationship }
  if (bio) {
    if (!nullableText(data.bio)) throw invalid()
    result.bio = data.bio
  }
  // Never merge hidden fields, even if a malformed response includes them.
  if (!details) return result
  if (detailFields.some(field => !nullableText(data[field]))) throw invalid()
  for (const field of detailFields) result[field] = data[field]
  if (data.profile === null) return { ...result, profile: null }
  const extra = data.profile
  if (!extra || extraFields.some(field => !nullableText(extra[field]))
    || (extra.interests !== null && (!Array.isArray(extra.interests) || extra.interests.some(item => typeof item !== 'string')))) throw invalid()
  return { ...result, profile: { ...Object.fromEntries(extraFields.map(field => [field, extra[field]])), interests: extra.interests ? [...extra.interests] : null } }
}

export function createUserProfileService(api) {
  return {
    async get(targetId, { signal } = {}) {
      if (!validProfileId(targetId)) throw new ApiError('Không tìm thấy hồ sơ.', { status: 404 })
      const payload = await api.request(`/v1/account/users/${encodeURIComponent(targetId)}`, { auth: true, signal })
      return parseUserProfile(payload?.data, targetId)
    },
  }
}
