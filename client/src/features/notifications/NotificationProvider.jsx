import { useContext, useEffect, useMemo } from 'react'
import { useAuth } from '../auth/useAuth.js'
import { NotificationContext } from './notificationContext.js'
import { createNotificationService } from './notificationService.js'
import { createNotificationStore } from './notificationStore.js'
import { MessageRealtimeContext } from '../messages/messageRealtimeContext.js'

function SessionNotifications({ userId, request, children }) {
  const realtime = useContext(MessageRealtimeContext)
  const store = useMemo(() => createNotificationStore(createNotificationService({ request }, userId)), [request, userId])
  useEffect(() => {
    void store.start()
    const stop = realtime?.listenNotifications(store.receive)
    return () => { stop?.(); store.dispose() }
  }, [store, realtime])
  return <NotificationContext.Provider value={store}>{children}</NotificationContext.Provider>
}
export default function NotificationProvider({ children }) {
  const { user, request, status } = useAuth()
  return status === 'authenticated' && user?.user_id
    ? <SessionNotifications key={user.user_id} userId={user.user_id} request={request}>{children}</SessionNotifications>
    : <NotificationContext.Provider value={null}>{children}</NotificationContext.Provider>
}
