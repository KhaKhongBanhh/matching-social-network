import { musicSelection, validateMusic } from '../music/music.js'
export const MAX_POST_LENGTH = 10000
export const MAX_IMAGES = 10
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
export const VISIBILITIES = { PUBLIC: 'Công khai', FRIENDS: 'Bạn bè', PRIVATE: 'Chỉ mình tôi' }
export const characterCount = value => Array.from(value).length

export function validatePost({ content, files, visibility, music, retainedMediaCount = 0 }) {
  const musicError = validateMusic(music)
  if (musicError) return musicError
  if (!Object.hasOwn(VISIBILITIES, visibility)) return 'Quyền xem bài viết không hợp lệ.'
  if (characterCount(content) > MAX_POST_LENGTH) return 'Nội dung tối đa 10.000 ký tự.'
  if (!content.trim() && files.length + retainedMediaCount === 0) return 'Hãy viết điều gì đó hoặc chọn ít nhất một ảnh.'
  if (files.length + retainedMediaCount > MAX_IMAGES) return 'Mỗi bài viết chỉ được chọn tối đa 10 ảnh/video, tính cả media đang giữ.'
  for (const file of files) {
    if (!IMAGE_TYPES.includes(file.type)) return `“${file.name}” không phải ảnh JPEG, PNG, GIF hoặc WebP.`
    if (file.size === 0) return `“${file.name}” là file rỗng.`
    if (file.size > MAX_IMAGE_BYTES) return `“${file.name}” vượt quá giới hạn 10 MB.`
  }
  return null
}

export function addImages(existing, selected) {
  const keys = new Set(existing.map(file => `${file.name}:${file.type}:${file.size}:${file.lastModified}`))
  const merged = [...existing]
  for (const file of selected) {
    const key = `${file.name}:${file.type}:${file.size}:${file.lastModified}`
    if (!keys.has(key)) { keys.add(key); merged.push(file) }
  }
  const error = validatePost({ content: 'image selection', files: merged, visibility: 'PUBLIC' })
  return { files: error ? existing : merged, error }
}

export function buildPostForm(draft) {
  const error = validatePost(draft)
  if (error) throw new Error(error)
  const form = new FormData()
  form.set('content', draft.content.trim())
  form.set('visibility', draft.visibility)
  if (draft.music) form.set('music', JSON.stringify(musicSelection(draft.music)))
  draft.files.forEach(file => form.append('media', file, file.name))
  return form
}
