import { authSession } from '../../services/api.js'
import { createProfileDrafts } from './profileDrafts.js'
import { createProfileService } from './profileService.js'

export const profileDrafts = createProfileDrafts()
export const profileService = createProfileService(authSession)
const unsubscribe = authSession.subscribe(() => profileDrafts.observeSession(authSession.getSnapshot()))
if (import.meta.hot) import.meta.hot.dispose(unsubscribe)
