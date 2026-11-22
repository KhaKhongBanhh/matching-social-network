import { ApiError } from '../../services/apiClient.js'
import { detailChanges, validateDetails } from './profileDetailsValidation.js'

export function createProfileDetailsService(session) {
  return {
    save(values, baseline, options) {
      const changes = detailChanges(values, baseline), errors = validateDetails(changes)
      if (Object.keys(errors).length) throw new ApiError('Vui lòng kiểm tra thông tin thêm.', { status: 400,
        errors: Object.entries(errors).map(([field, message]) => ({ field, message })) })
      if (!Object.keys(changes).length) throw new ApiError('Bạn chưa thay đổi thông tin.', { status: 400, code: 'NO_CHANGES' })
      return session.updateProfile(changes, options)
    },
    reload: options => session.reloadProfile(options),
  }
}
