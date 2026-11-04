import { useContext, useEffect, useMemo } from 'react'
import { io } from 'socket.io-client'
import { AuthContext } from '../auth/authContext.js'
import { useAuth } from '../auth/useAuth.js'
import { createMessageRealtime } from './messageRealtime.js'
import { MessageRealtimeContext } from './messageRealtimeContext.js'

function SessionRealtime({ session, children }) {
  const realtime = useMemo(() => createMessageRealtime(session, options => io(import.meta.env.VITE_SOCKET_URL || undefined, options)), [session])
  useEffect(() => {
    realtime.start()
    const resume = () => { if (document.visibilityState === 'visible') realtime.resume() }
    window.addEventListener('focus', resume); document.addEventListener('visibilitychange', resume)
    return () => { window.removeEventListener('focus', resume); document.removeEventListener('visibilitychange', resume); realtime.dispose() }
  }, [realtime])
  return <MessageRealtimeContext.Provider value={realtime}>{children}</MessageRealtimeContext.Provider>
}
export default function MessageRealtimeProvider({ children }) {
  const session = useContext(AuthContext), { status, user } = useAuth()
  return status === 'authenticated' && user?.user_id
    ? <SessionRealtime key={user.user_id} session={session}>{children}</SessionRealtime>
    : <MessageRealtimeContext.Provider value={null}>{children}</MessageRealtimeContext.Provider>
}
