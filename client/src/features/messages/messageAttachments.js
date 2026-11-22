export const attachmentTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
export function validateAttachments(files) {
  if (files.length > 5) return 'Mỗi tin nhắn tối đa 5 tệp.'
  if (files.some(file => !attachmentTypes.includes(file.type))) return 'Chọn ảnh JPEG, PNG, WebP hoặc PDF.'
  if (files.some(file => !file.size || file.size > 10 * 1024 * 1024)) return 'Mỗi tệp cần có nội dung và tối đa 10 MiB.'
  return null
}
