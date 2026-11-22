import { ApiError } from '../../services/apiClient.js'
import { profileChanges, validateProfile } from './profileValidation.js'

export function createProfileService(session) {
  return {
    save(values, baseline, options) {
      const errors = validateProfile(values)
      if (Object.keys(errors).length) throw new ApiError('Vui lòng kiểm tra thông tin hồ sơ.', {
        status: 400, errors: Object.entries(errors).map(([field, message]) => ({ field, message })),
      })
      const changes = profileChanges(values, baseline)
      if (!Object.keys(changes).length) throw new ApiError('Bạn chưa thay đổi thông tin.', { status: 400, code: 'NO_CHANGES' })
      return session.updateUser(changes, options)
    },
    reload: options => session.reloadUser(options),
  }
}
