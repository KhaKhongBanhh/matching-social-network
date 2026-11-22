import { ApiError } from '../../services/apiClient.js'

export const PRIVACY_OPTIONS = [
  { value: 'PUBLIC', label: 'Công khai', description: 'Thành viên có thể xem thông tin hồ sơ và danh sách bạn bè của bạn.' },
  { value: 'FRIENDS', label: 'Bạn bè', description: 'Bạn bè được xem thông tin chi tiết và danh sách bạn bè. Người khác vẫn thấy tên, ảnh đại diện và tiểu sử.' },
  { value: 'PRIVATE', label: 'Chỉ mình tôi', description: 'Chỉ bạn được xem thông tin chi tiết và danh sách bạn bè. Thành viên khác vẫn thấy tên và ảnh đại diện.' },
]
export const NOTIFICATION_OPTIONS = [
  { value: 'friend_requests', label: 'Kết bạn', description: 'Lời mời kết bạn và chấp nhận lời mời.' },
  { value: 'post_likes', label: 'Lượt thích và chia sẻ', description: 'Lượt thích hoặc chia sẻ bài viết của bạn.' },
  { value: 'post_comments', label: 'Bình luận', description: 'Bình luận trên bài viết và lượt thích bình luận của bạn.' },
  { value: 'messages', label: 'Tin nhắn và cuộc gọi', description: 'Thông báo tin nhắn và cuộc gọi.' },
  { value: 'dating_matches', label: 'Tương hợp hẹn hò', description: 'Thông báo khi có tương hợp mới.' },
]
const invalid = () => new ApiError('Chưa nhận được cấu hình hợp lệ từ máy chủ.', { code: 'INVALID_RESPONSE' })

export function createPreferenceService(auth, kind) {
  const privacy = kind === 'privacy'
  const keys = privacy ? ['privacy_level'] : NOTIFICATION_OPTIONS.map(option => option.value)
  function parse(data) {
    if (!data || (privacy ? !PRIVACY_OPTIONS.some(option => option.value === data.privacy_level)
      : keys.some(key => typeof data[key] !== 'boolean'))) throw invalid()
    return Object.fromEntries(keys.map(key => [key, data[key]]))
  }
  return {
    async read(signal) {
      if (privacy) return parse(await auth.reloadProfile({ signal }))
      return parse((await auth.request('/v1/notifications/settings', { auth: true, signal }))?.data)
    },
    async save(changes, signal) {
      if (!Object.keys(changes).length || Object.keys(changes).some(key => !keys.includes(key))) {
        throw new ApiError('Cài đặt không hợp lệ.', { status: 400 })
      }
      if (privacy) {
        parse(changes)
        return parse(await auth.updatePrivacy(changes.privacy_level, { signal }))
      }
      if (Object.values(changes).some(value => typeof value !== 'boolean')) throw new ApiError('Cài đặt không hợp lệ.', { status: 400 })
      const payload = await auth.request('/v1/notifications/settings', { method: 'PUT', auth: true, body: changes, signal })
      const result = parse(payload?.data)
      if (Object.entries(changes).some(([key, value]) => result[key] !== value)) throw invalid()
      return result
    },
  }
}
