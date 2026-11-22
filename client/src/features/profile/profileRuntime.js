import { authSession } from '../../services/api.js'
import { createProfileDrafts } from './profileDrafts.js'
import { createProfileService } from './profileService.js'
import { createProfileMediaDrafts } from './profileMediaDrafts.js'
import { createProfileDetailsDrafts } from './profileDetailsDrafts.js'

export const profileDrafts = createProfileDrafts()
export const profileService = createProfileService(authSession)
export const profileMediaDrafts = createProfileMediaDrafts()
export const profileDetailsDrafts = createProfileDetailsDrafts()
const unsubscribe = authSession.subscribe(() => {
  const session = authSession.getSnapshot()
  profileDrafts.observeSession(session)
  profileMediaDrafts.observeSession(session)
  profileDetailsDrafts.observeSession(session)
})
if (import.meta.hot) import.meta.hot.dispose(unsubscribe)
