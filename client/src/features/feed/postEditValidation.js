import { addImages, MAX_IMAGES, validatePost } from './postValidation.js'
import { musicSelection } from '../music/music.js'

export const retainedMedia = draft => draft.existingMedia.filter(media => !draft.removedIds.includes(media.media_id))

export function validatePostEdit(draft) {
  const ids = new Set(draft.existingMedia.map(media => media.media_id))
  if (ids.size !== draft.existingMedia.length || draft.existingMedia.some(media => typeof media.media_id !== 'string')
    || draft.removedIds.some(id => !ids.has(id))) return 'Danh sách media của bài viết không hợp lệ. Hãy tải lại bản đã lưu.'
  return validatePost({ ...draft, retainedMediaCount: retainedMedia(draft).length })
}

export function selectEditImages(draft, selected) {
  const result = addImages(draft.files, selected)
  if (!result.error && retainedMedia(draft).length + result.files.length > MAX_IMAGES) {
    return { files: draft.files, error: 'Tổng ảnh/video đang giữ và ảnh mới không được vượt quá 10.' }
  }
  return result
}

export function buildPostEditForm(draft) {
  const problem = validatePostEdit(draft)
  if (problem) throw new Error(problem)
  const form = new FormData()
  form.set('content', draft.content.trim())
  form.set('visibility', draft.visibility)
  form.set('music', JSON.stringify(musicSelection(draft.music)))
  form.set('remove_media_ids', JSON.stringify([...new Set(draft.removedIds)]))
  draft.files.forEach(file => form.append('media', file, file.name))
  return form
}
