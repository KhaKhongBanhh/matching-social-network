import { useEffect, useMemo } from 'react'
import { useAuth } from '../auth/useAuth.js'
import { NotificationContext } from './notificationContext.js'
import { createNotificationService } from './notificationService.js'
import { createNotificationStore } from './notificationStore.js'

function SessionNotifications({ userId, request, children }) {
  const store = useMemo(() => createNotificationStore(createNotificationService({ request }, userId)), [request, userId])
  useEffect(() => { void store.start(); return () => store.dispose() }, [store])
  return <NotificationContext.Provider value={store}>{children}</NotificationContext.Provider>
}
export default function NotificationProvider({ children }) {
  const { user, request, status } = useAuth()
  return status === 'authenticated' && user?.user_id
    ? <SessionNotifications key={user.user_id} userId={user.user_id} request={request}>{children}</SessionNotifications>
    : <NotificationContext.Provider value={null}>{children}</NotificationContext.Provider>
}
