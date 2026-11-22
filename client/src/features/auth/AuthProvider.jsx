import { useEffect } from 'react'
import { AuthContext } from './authContext.js'
import { authSession } from '../../services/api.js'

export default function AuthProvider({ children, session = authSession }) {
  useEffect(() => { void session.restore() }, [session])
  return <AuthContext.Provider value={session}>{children}</AuthContext.Provider>
}
