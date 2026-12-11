import { ApiError } from '../../services/apiClient.js'
import { parseDatingCatalog } from '../dating/datingCatalog.js'

const path = '/v1/settings/ai-consent/interests'
const states = ['normal', 'reduced', 'suppressed']
const sources = ['social', 'dating']
const topicId = value => typeof value === 'string' && /^[a-z][a-z0-9_]{0,49}$/.test(value)

function parseProfile(response) {
  const data = response?.data
  const validLearned = rows => Array.isArray(rows) && rows.every(row =>
    topicId(row?.topic_id) && ['normal', 'reduced'].includes(row.state) && typeof row.affinity_ready === 'boolean')
  if (response?.success !== true || data?.version !== 1 || !Array.isArray(data.declared_interests) ||
    !data.declared_interests.every(topicId) || !validLearned(data.learned_social_interests) ||
    !validLearned(data.learned_dating_preferences) || !Array.isArray(data.controls) ||
    !data.controls.every(row => topicId(row?.topic_id) && sources.includes(row.source) && states.includes(row.state))) {
    throw new ApiError('Chưa xác nhận được hồ sơ sở thích.', { code: 'INVALID_RESPONSE' })
  }
  return {
    declared: data.declared_interests,
    learned: { social: data.learned_social_interests, dating: data.learned_dating_preferences },
    controls: data.controls,
  }
}

export function createMatchingInterestsService(request) {
  return {
    async read(signal) {
      return parseProfile(await request(path, { auth: true, signal }))
    },
    async catalog(signal) {
      return parseDatingCatalog((await request('/v1/dating/catalog', { auth: true, signal })).data)
    },
    async update(source, id, state, signal) {
      return parseProfile(await request(path, {
        auth: true, signal, method: 'PUT', body: { source, topic_id: id, state },
      }))
    },
  }
}
