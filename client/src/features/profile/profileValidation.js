export const PROFILE_FIELDS = ['full_name', 'bio', 'location', 'website', 'date_of_birth', 'gender']
export const GENDERS = { '': 'Chưa cung cấp', MALE: 'Nam', FEMALE: 'Nữ', OTHER: 'Khác' }
const count = value => Array.from(value).length
export const profileValues = user => Object.fromEntries(PROFILE_FIELDS.map(field => [field, user?.[field] ?? '']))

export function profileChanges(values, baseline) {
  const changes = {}
  for (const field of PROFILE_FIELDS) {
    const value = values[field].trim() || (field === 'full_name' ? '' : null)
    const original = baseline[field]?.trim() || (field === 'full_name' ? '' : null)
    if (value !== original) changes[field] = value
  }
  return changes
}

export function websiteUrl(value) {
  if (!value || /[\s<>\\]/u.test(value) || !/^https?:\/\//i.test(value)) return null
  try {
    const url = new URL(value)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || !url.hostname) return null
    return url.href
  } catch { return null }
}

export function validateProfile(values) {
  const errors = {}
  const name = values.full_name.trim()
  if (count(name) < 2 || count(name) > 100) errors.full_name = 'Họ tên phải từ 2–100 ký tự.'
  if (count(values.bio.trim()) > 500) errors.bio = 'Giới thiệu tối đa 500 ký tự.'
  if (count(values.location.trim()) > 255) errors.location = 'Nơi sống tối đa 255 ký tự.'
  const website = values.website.trim()
  if (count(website) > 255 || (website && !websiteUrl(website))) errors.website = 'Nhập URL http:// hoặc https:// hợp lệ, tối đa 255 ký tự.'
  if (!Object.hasOwn(GENDERS, values.gender)) errors.gender = 'Giới tính không hợp lệ.'
  const date = values.date_of_birth.trim()
  if (date) {
    const parsed = new Date(`${date}T00:00:00Z`)
    if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime())
      || parsed.toISOString().slice(0, 10) !== date || date > new Date().toISOString().slice(0, 10)) {
      errors.date_of_birth = 'Chọn ngày sinh hợp lệ và không ở tương lai.'
    }
  }
  return errors
}

export function profileFieldErrors(error) {
  return Object.fromEntries((Array.isArray(error?.errors) ? error.errors : [])
    .filter(item => PROFILE_FIELDS.includes(item.field) && typeof item.message === 'string')
    .map(item => [item.field, item.message]))
}
