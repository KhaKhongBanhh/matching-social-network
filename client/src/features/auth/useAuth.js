import { useContext, useSyncExternalStore } from 'react'
import { AuthContext } from './authContext.js'

export function useAuth() {
  const session = useContext(AuthContext)
  if (!session) throw new Error('useAuth requires AuthProvider')
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot)
  return { ...state, login: session.login, logout: session.logout,
    updateUserMedia: session.updateUserMedia, reloadUser: session.reloadUser,
    retry: () => session.restore({ retry: true }), dismissNotice: session.dismissNotice }
}
