import { useContext, useSyncExternalStore } from 'react'
import { AuthContext } from './authContext.js'

export function useAuth() {
  const session = useContext(AuthContext)
  if (!session) throw new Error('useAuth requires AuthProvider')
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot)
  return { ...state, login: session.login, loginAdmin: session.loginAdmin, loginWithGoogle: session.loginWithGoogle, logout: session.logout,
    request: session.request,
    updateUserMedia: session.updateUserMedia, reloadUser: session.reloadUser,
    updateProfile: session.updateProfile, reloadProfile: session.reloadProfile, updatePrivacy: session.updatePrivacy,
    retry: () => session.restore({ retry: true }), dismissNotice: session.dismissNotice }
}
