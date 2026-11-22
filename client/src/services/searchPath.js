export const validSearchQuery = value => typeof value === 'string' && value.trim().length > 0 && Array.from(value.trim()).length <= 200
export const searchPath = (query = '', type = 'users') => `/search?${new URLSearchParams({ q: query.trim(), type: type === 'posts' ? 'posts' : 'users' })}`
export function searchReturnPath(value) {
  if (typeof value !== 'string' || !value.startsWith('/search?') || value.includes('#') || value.includes('\\')) return null
  const params = new URLSearchParams(value.slice(8)), q = params.get('q') || ''
  return validSearchQuery(q) ? searchPath(q, params.get('type')) : null
}
