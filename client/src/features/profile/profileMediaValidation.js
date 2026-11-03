export const MEDIA_KINDS = { avatar: 'avatar', cover: 'ảnh bìa' }
export const PROFILE_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_PROFILE_IMAGE_BYTES = 5 * 1024 * 1024
export function validateProfileImage(file) {
  if (!(file instanceof Blob) || !file.size) return 'Hãy chọn một ảnh không rỗng.'
  if (!PROFILE_IMAGE_TYPES.includes(file.type)) return 'Chỉ nhận ảnh JPEG, PNG hoặc WebP.'
  if (file.size > MAX_PROFILE_IMAGE_BYTES) return 'Ảnh tối đa 5 MB.'
  return null
}
