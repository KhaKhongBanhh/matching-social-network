import { ApiError } from '../../services/apiClient.js'

export function validateRegistration(values) {
  const errors = {}
  const length = value => Array.from(value).length
  if (length(values.full_name.trim()) < 2 || length(values.full_name.trim()) > 100) errors.full_name = 'Họ tên cần từ 2 đến 100 ký tự.'
  if (!/^[a-zA-Z0-9_]{3,50}$/.test(values.username.trim())) errors.username = 'Dùng 3–50 chữ cái, chữ số hoặc dấu gạch dưới.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = 'Vui lòng nhập email hợp lệ.'
  if (length(values.password) < 8 || !/[a-z]/.test(values.password) || !/[A-Z]/.test(values.password) || !/\d/.test(values.password)) errors.password = 'Dùng ít nhất 8 ký tự, có chữ hoa, chữ thường và số.'
  if (!values.confirm_password || values.confirm_password !== values.password) errors.confirm_password = 'Mật khẩu xác nhận chưa khớp.'
  return errors
}

export function registrationFieldErrors(error) {
  const fields = {}
  for (const entry of Array.isArray(error?.errors) ? error.errors : []) {
    if (['full_name', 'username', 'email', 'password', 'confirm_password'].includes(entry.field) && typeof entry.message === 'string') fields[entry.field] = entry.message
  }
  if (error.status === 409) {
    if (/email/i.test(error.message)) fields.email = 'Email đã được sử dụng.'
    else if (/username/i.test(error.message)) fields.username = 'Tên tài khoản đã được sử dụng.'
  }
  return fields
}

export function createRegistrationService({ request }) {
  return {
    async register(values, signal) {
      const errors = validateRegistration(values)
      if (Object.keys(errors).length) throw new ApiError('Kiểm tra lại thông tin đăng ký.', { status: 400, errors: Object.entries(errors).map(([field, message]) => ({ field, message })) })
      const body = { ...values, full_name: values.full_name.trim(), username: values.username.trim(), email: values.email.trim() }
      const payload = await request('/v1/auth/register', { method: 'POST', body, signal })
      const account = payload?.data
      if (typeof account?.account_id !== 'string' || !account.account_id || account.username !== body.username || typeof account.email !== 'string' || !account.email || account.is_email_verified !== false) {
        throw new ApiError('Chưa xác nhận được kết quả đăng ký. Bạn có thể thử đăng nhập hoặc gửi lại email xác thực.', { code: 'INVALID_RESPONSE' })
      }
      return { email: account.email }
    },
    resend: (email, signal) => request('/v1/auth/resend-verification', { method: 'POST', body: { email }, signal }),
    verify: (token, signal) => request('/v1/auth/verify-email', { query: { token }, signal }),
  }
}
