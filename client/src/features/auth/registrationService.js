import { ApiError } from '../../services/apiClient.js'

export const validRegistrationEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) && value.trim().length <= 255

export function validateRegistration(values) {
  const errors = {}
  const length = value => Array.from(value).length
  if (length(values.full_name.trim()) < 2 || length(values.full_name.trim()) > 100) errors.full_name = 'Họ tên cần từ 2 đến 100 ký tự.'
  if (!/^[a-zA-Z0-9_]{3,50}$/.test(values.username.trim())) errors.username = 'Dùng 3–50 chữ cái, chữ số hoặc dấu gạch dưới.'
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
    async requestCode(email, signal) {
      const { data } = await request('/v1/auth/register', { method: 'POST', query: { step: 'code' }, body: { email: email.trim() }, signal })
      if (!Number.isInteger(data?.expires_in) || data.expires_in < 0 || data.expires_in > 90) {
        throw new ApiError('Chưa xác nhận được yêu cầu gửi mã.', { code: 'INVALID_RESPONSE' })
      }
      return data.expires_in
    },
    async verifyCode(email, code, signal) {
      const { data } = await request('/v1/auth/register', { method: 'POST', query: { step: 'verify' }, body: { email: email.trim(), code }, signal })
      if (typeof data?.registration_ticket !== 'string' || !/^[a-f0-9]{64}$/.test(data.registration_ticket)) {
        throw new ApiError('Chưa xác nhận được kết quả xác thực email.', { code: 'INVALID_RESPONSE' })
      }
      return data.registration_ticket
    },
    async register(values, ticket, signal) {
      const errors = validateRegistration(values)
      if (Object.keys(errors).length) throw new ApiError('Kiểm tra lại thông tin đăng ký.', { status: 400, errors: Object.entries(errors).map(([field, message]) => ({ field, message })) })
      const { full_name, username, password, confirm_password } = values
      const body = { full_name: full_name.trim(), username: username.trim(), password, confirm_password, registration_ticket: ticket }
      const payload = await request('/v1/auth/register', { method: 'POST', body, signal })
      const account = payload?.data
      if (typeof account?.account_id !== 'string' || !account.account_id || account.username !== body.username || typeof account.email !== 'string' || !account.email || account.is_email_verified !== true) {
        throw new ApiError('Chưa xác nhận được kết quả đăng ký. Bạn có thể thử đăng nhập.', { code: 'INVALID_RESPONSE' })
      }
      return { email: account.email }
    },
    resend: (email, signal) => request('/v1/auth/resend-verification', { method: 'POST', body: { email }, signal }),
    verify: (token, signal) => request('/v1/auth/verify-email', { query: { token }, signal }),
  }
}
