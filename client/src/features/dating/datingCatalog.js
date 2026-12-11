import { ApiError } from '../../services/apiClient.js'

const validOption = item => typeof item?.id === 'string' && item.id.length > 0 &&
  typeof item.label === 'string' && item.label.trim().length > 0
const validOptions = options => Array.isArray(options) && options.length > 0 &&
  options.every(validOption) && new Set(options.map(item => item.id)).size === options.length

export function parseDatingCatalog(data) {
  const groups = data?.interest_groups
  const tags = Array.isArray(groups) ? groups.flatMap(group => group?.tags ?? []) : []
  if (!Number.isSafeInteger(data?.taxonomy_version) || data.taxonomy_version < 1 ||
    !Number.isSafeInteger(data?.max_interest_tags) || data.max_interest_tags < 1 ||
    !validOptions(data?.goals) || !validOptions(groups) || !groups.every(group => validOptions(group.tags)) ||
    !validOptions(tags) || tags.length < data.max_interest_tags) {
    throw new ApiError('Chưa đọc được danh mục mục tiêu và sở thích.', { code: 'INVALID_RESPONSE' })
  }
  return {
    ...data,
    goalsById: new Map(data.goals.map(item => [item.id, item.label])),
    tagsById: new Map(tags.map(item => [item.id, item.label])),
  }
}

export function addDatingFields(body, { datingGoal, interestTags }) {
  if (datingGoal !== undefined) body.set('dating_goal', datingGoal ?? '')
  if (interestTags !== undefined) body.set('interest_tags', JSON.stringify(interestTags))
}
