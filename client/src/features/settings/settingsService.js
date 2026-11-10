import { ApiError } from '../../services/apiClient.js'
import { recoveryErrors } from '../auth/recoveryService.js'

export function passwordChangeErrors(values) {
  const errors = recoveryErrors('reset', { ...values, email: 'validation@example.test' })
  if (!values.current_password) errors.current_password = 'Nhập mật khẩu hiện tại.'
  if (values.new_password && values.new_password === values.current_password) errors.new_password = 'Mật khẩu mới phải khác mật khẩu hiện tại.'
  return errors
}

export function createSettingsService({ request }) {
  async function write(path, options) {
    const payload = await request(path, { ...options, auth: true })
    if (payload?.success !== true) throw new ApiError('Chưa xác nhận được kết quả từ máy chủ.', { code: 'INVALID_RESPONSE' })
    return payload
  }
  return {
    async sessions(signal) {
      const payload = await request('/v1/settings/sessions', { auth: true, signal })
      const rows = payload?.data
      if (!Array.isArray(rows) || rows.some(row => typeof row?.token_id !== 'string' || !row.token_id
        || typeof row.is_current !== 'boolean' || !row.device_info
        || ['device', 'browser', 'os'].some(key => typeof row.device_info[key] !== 'string')
        || !Number.isFinite(Date.parse(row.created_at)))
        || new Set(rows.map(row => row.token_id)).size !== rows.length || rows.filter(row => row.is_current).length > 1) {
        throw new ApiError('Chưa đọc được danh sách phiên đăng nhập hợp lệ.', { code: 'INVALID_RESPONSE' })
      }
      return rows
    },
    revoke(target, signal) {
      if (target !== 'others' && (typeof target?.token_id !== 'string' || !target.token_id || target.is_current)) {
        throw new ApiError('Hãy chọn một phiên đăng nhập khác.', { status: 400 })
      }
      const suffix = target === 'others' ? '' : '/' + encodeURIComponent(target.token_id)
      return write('/v1/settings/sessions' + suffix, { method: 'DELETE', signal })
    },
    changePassword(values, signal) {
      const errors = passwordChangeErrors(values)
      if (Object.keys(errors).length) throw new ApiError('Kiểm tra lại thông tin mật khẩu.', { status: 400 })
      return write('/v1/auth/change-password', { method: 'PUT', body: values, signal })
    },
  }
}
