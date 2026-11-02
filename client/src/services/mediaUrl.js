export function resolveMediaUrl(value, apiBase = '/api') {
  if (typeof value !== 'string' || !value) return null
  try {
    if (value.startsWith('/uploads/')) {
      const base = /^https?:\/\//.test(apiBase) ? apiBase : 'https://local.invalid'
      const url = new URL(value, base)
      if (!url.pathname.startsWith('/uploads/')) return null
      return base === 'https://local.invalid' ? `${url.pathname}${url.search}` : url.href
    }
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : null
  } catch { return null }
}
