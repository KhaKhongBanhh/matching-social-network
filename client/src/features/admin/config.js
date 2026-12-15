export const sections = {
  dashboard: ['Tổng quan', 'DASHBOARD_VIEW'],
  reports: ['Báo cáo', 'REPORT_REVIEW', 'report_id', ['PENDING','REVIEWED','RESOLVED','DISMISSED']],
  appeals: ['Khiếu nại', 'REPORT_REVIEW', 'appeal_id', ['PENDING','APPROVED','REJECTED']],
  users: ['Người dùng', 'USER_MANAGE', 'account_id', ['ACTIVE','LOCKED','DISABLED','UNVERIFIED']],
  posts: ['Bài viết', 'CONTENT_MODERATE', 'post_id', ['VISIBLE','REMOVED']],
  comments: ['Bình luận', 'CONTENT_MODERATE', 'comment_id', ['VISIBLE','REMOVED','HIDDEN']],
  'dating-profiles': ['Hẹn hò', 'DATING_MODERATE', 'dating_profile_id', ['ACTIVE','HIDDEN','SUSPENDED']],
  'audit-logs': ['Nhật ký quản trị', 'AUDIT_VIEW', 'log_id'],
}
export const labels = {
  USER: 'Tài khoản', POST: 'Bài viết', COMMENT: 'Bình luận', DATING_PROFILE: 'Hồ sơ hẹn hò',
  REPORT: 'Báo cáo', APPEAL: 'Khiếu nại', PENDING: 'Chờ xử lý', REVIEWED: 'Đang xét',
  RESOLVED: 'Đã xử lý', DISMISSED: 'Đã bác bỏ', APPROVED: 'Đã chấp thuận', REJECTED: 'Đã từ chối',
  ACTIVE: 'Hoạt động', UNVERIFIED: 'Chưa xác thực', LOCKED: 'Đã khóa', DISABLED: 'Vô hiệu hóa',
  VISIBLE: 'Hiển thị', REMOVED: 'Đã gỡ', HIDDEN: 'Đang ẩn', SUSPENDED: 'Đình chỉ',
  EXPIRED: 'Hết hạn', ISSUED: 'Đã gửi', REVERSED: 'Đã đảo quyết định',
  PUBLIC: 'Công khai', FRIENDS: 'Bạn bè', PRIVATE: 'Riêng tư',
  WARN: 'Cảnh cáo', LOCK: 'Khóa tài khoản', UNLOCK: 'Mở khóa', REMOVE: 'Gỡ nội dung',
  RESTORE: 'Khôi phục', SUSPEND: 'Đình chỉ hẹn hò', LIFT_SUSPENSION: 'Gỡ đình chỉ', REVOKE_WARNING: 'Thu hồi cảnh cáo',
  REVIEW_REPORT: 'Tiếp nhận báo cáo', RESOLVE_REPORT: 'Xử lý báo cáo', DISMISS_REPORT: 'Bác báo cáo',
  APPROVE_APPEAL: 'Chấp thuận khiếu nại', REJECT_APPEAL: 'Từ chối khiếu nại',
}
export const permissions = { LOCK: 'USER_MANAGE', WARN: 'USER_WARN', REMOVE: 'CONTENT_MODERATE', SUSPEND: 'DATING_MODERATE' }
export const fmt = n => Number(n).toLocaleString('vi-VN')
export const stamp = t => t ? new Date(t).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'
export const day = d => d.slice(5).split('-').reverse().join('/')
export const link = (section, id) => 'admin/' + section + '/' + encodeURIComponent(id)
export const resources = { USER: 'users', POST: 'posts', COMMENT: 'comments', DATING_PROFILE: 'dating-profiles', REPORT: 'reports', APPEAL: 'appeals' }

export function decisionBody(action, values) {
  const result = { reason: values.get('reason').trim() }
  if (['RESOLVED','DISMISSED','APPROVED','REJECTED'].includes(action)) result.status = action
  if (action === 'RESOLVED' && values.get('action')) result.action = values.get('action')
  if (['LOCK','SUSPEND'].includes(result.action || action) && values.get('expiresAt')) {
    result.expiresAt = new Date(values.get('expiresAt') + '+07:00').toISOString()
  }
  return result
}
