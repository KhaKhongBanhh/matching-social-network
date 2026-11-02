export function validateLogin({ email, password }) {
  const errors = {}
  if (!email.trim()) errors.email = 'Vui lòng nhập email.'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = 'Địa chỉ email chưa hợp lệ.'
  // Login must accept existing passwords, not enforce registration complexity.
  if (!password) errors.password = 'Vui lòng nhập mật khẩu.'
  return errors
}

export function loginFieldErrors(error) {
  const result = {}
  if (Array.isArray(error?.errors)) {
    for (const item of error.errors) {
      if (['email', 'password'].includes(item.field) && typeof item.message === 'string') {
        result[item.field] = item.message
      }
    }
  }
  return result
}
