export const MAX_COMMENT_LENGTH = 2000
export const commentLength = value => Array.from(value.trim()).length

export function validateComment(content) {
  if (typeof content !== 'string' || !content.trim()) return 'Hãy nhập nội dung bình luận.'
  if (commentLength(content) > MAX_COMMENT_LENGTH) return 'Bình luận tối đa 2.000 ký tự.'
  return null
}
