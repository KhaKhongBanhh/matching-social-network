import { ApiError } from '../../services/apiClient.js'

export function recoveryErrors(step, values) {
  const errors = {}
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = 'Vui lòng nhập email hợp lệ.'
  if (step === 'otp' && !/^\d{6}$/.test(values.otp.trim())) errors.otp = 'Nhập mã gồm 6 chữ số trong email.'
  if (step === 'reset') {
    const password = values.new_password
    if (Array.from(password).length < 8 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) errors.new_password = 'Dùng ít nhất 8 ký tự, có chữ hoa, chữ thường và số.'
    if (!values.confirm_password || values.confirm_password !== password) errors.confirm_password = 'Mật khẩu xác nhận chưa khớp.'
  }
  return errors
}

export function createRecoveryService({ request }) {
  return {
    send: (email, signal) => request('/v1/auth/forgot-password', { method: 'POST', body: { email: email.trim() }, signal }),
    async verify(email, otp, signal) {
      const result = await request('/v1/auth/verify-otp', { method: 'POST', body: { email: email.trim(), otp: otp.trim() }, signal })
      if (!/^[a-f0-9]{64}$/.test(result?.data?.reset_token)) throw new ApiError('Chưa nhận được kết quả xác thực. Hãy yêu cầu mã mới.', { code: 'INVALID_RESPONSE' })
      return result.data.reset_token
    },
    reset: (token, values, signal) => request('/v1/auth/reset-password', {
      method: 'POST', body: { reset_token: token, new_password: values.new_password, confirm_password: values.confirm_password }, signal,
    }),
  }
}
