export const DETAIL_FIELDS = ['phone_number', 'relationship_status', 'education', 'work', 'interests']
export const DETAIL_TEXT = {
  phone_number: { label: 'Số điện thoại', max: 20 },
  relationship_status: { label: 'Tình trạng mối quan hệ', max: 50 },
  education: { label: 'Học vấn', max: 500 },
  work: { label: 'Công việc', max: 500 },
}
export const normalizeInterest = text => text.normalize('NFC').trim().replace(/\s+/gu, ' ')
export const detailValues = profile => ({ ...Object.fromEntries(Object.keys(DETAIL_TEXT).map(field => [field, profile?.[field] ?? ''])), interests: [...(profile?.interests || [])] })
const normalized = (field, value) => field === 'interests' ? value.map(normalizeInterest) : value.trim() || null

export function detailChanges(values, baseline) {
  return Object.fromEntries(DETAIL_FIELDS.map(field => [field, normalized(field, values[field])])
    .filter(([field, value]) => JSON.stringify(value) !== JSON.stringify(normalized(field, baseline[field]))))
}

// Validate submitted fields only so unrelated legacy values are never truncated.
export function validateDetails(changes) {
  const errors = {}
  for (const [field, { label, max }] of Object.entries(DETAIL_TEXT)) {
    const value = changes[field]
    if (value === undefined || value === null) continue
    if (typeof value !== 'string' || Array.from(value.trim()).length > max) errors[field] = `${label} phải là chuỗi tối đa ${max} ký tự.`
    else if (field === 'phone_number' && value.trim() && !/^(?=.*[0-9])[0-9+\-\s()]+$/.test(value.trim())) errors[field] = 'Số điện thoại không hợp lệ.'
  }
  if (changes.interests !== undefined) {
    const items = changes.interests
    if (!Array.isArray(items) || items.length > 10) errors.interests = 'Bạn có thể thêm tối đa 10 sở thích.'
    else if (items.some(item => typeof item !== 'string' || !normalizeInterest(item) || Array.from(normalizeInterest(item)).length > 40)) errors.interests = 'Mỗi sở thích phải từ 1–40 ký tự.'
    else if (new Set(items.map(item => normalizeInterest(item).toLowerCase())).size !== items.length) errors.interests = 'Sở thích này đã có trong danh sách.'
  }
  return errors
}

export function detailFieldErrors(error) {
  return Object.fromEntries((Array.isArray(error?.errors) ? error.errors : [])
    .map(item => ({ ...item, field: /^interests\[\d+\]$/.test(item.field) ? 'interests' : item.field }))
    .filter(item => DETAIL_FIELDS.includes(item.field) && typeof item.message === 'string')
    .map(item => [item.field, item.message]))
}
