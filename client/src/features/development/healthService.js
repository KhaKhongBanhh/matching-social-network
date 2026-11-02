import { api } from '../../services/api.js'

export async function checkHealth({ signal } = {}) {
  const result = await api.request('/health', { signal })
  if (result?.status !== 'OK' || !Number.isFinite(Date.parse(result.timestamp))) {
    throw new Error('Response không đúng health endpoint của backend DucPM88.')
  }
  return result
}
