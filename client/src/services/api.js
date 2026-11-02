import { createApiClient } from './apiClient.js'

export const api = createApiClient({
  baseUrl: import.meta.env.VITE_API_BASE_URL || '/api',
})

// The auth feature will supply an in-memory token getter via createApiClient.
// No token is persisted or refresh request made in this setup milestone.
