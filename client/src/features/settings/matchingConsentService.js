import { ApiError } from '../../services/apiClient.js'

const path = '/v1/settings/ai-consent/scopes'
const scopeKeys = ['dating_personalization', 'social_personalization', 'evaluation_training']

function parseConsent(response) {
  const current = response?.data
  if (response?.success !== true || current?.version !== 1 || scopeKeys.some(key => {
    const scope = current.scopes?.[key]
    return typeof scope?.granted !== 'boolean' || !Number.isSafeInteger(scope.epoch) || scope.epoch < 0
  })) {
    throw new ApiError('Chưa xác nhận được quyền sử dụng dữ liệu AI.', { code: 'INVALID_RESPONSE' })
  }
  return current.scopes
}

export function createMatchingConsentService(request) {
  return {
    async read(signal) {
      return parseConsent(await request(path, { auth: true, signal }))
    },
    async update(scope, granted, epoch, signal) {
      return parseConsent(await request(path, {
        auth: true, signal, method: 'PUT', body: { scope, granted, expected_epoch: epoch },
      }))
    },
  }
}
