import { createAuthSession } from '../features/auth/session.js'

export const authSession = createAuthSession({
  baseUrl: import.meta.env.VITE_API_BASE_URL || '/api',
  signedOut: {
    get: () => {
      try { return sessionStorage.getItem('gan:signed-out') === '1' }
      catch { return false }
    },
    set: value => {
      try {
        if (value) sessionStorage.setItem('gan:signed-out', '1')
        else sessionStorage.removeItem('gan:signed-out')
      } catch { /* Session still works in memory when browser storage is disabled. */ }
    },
  },
  runCookieTask: work => navigator.locks
    ? navigator.locks.request('gan:auth-cookie', work)
    : work(),
})

export const api = { request: authSession.request }
