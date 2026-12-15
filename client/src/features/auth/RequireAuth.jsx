import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './useAuth.js'
import SessionStatus from './SessionStatus.jsx'

export default function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'guest') return <Navigate to={/^\/admin(?:\/|$)/i.test(location.pathname) ? '/admin/login' : '/login'} replace state={{ from: location.pathname + location.search + location.hash }} />
  if (status !== 'authenticated') return <SessionStatus />
  return <Outlet />
}
