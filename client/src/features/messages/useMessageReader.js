import { useContext, useEffect, useMemo, useSyncExternalStore } from 'react'
import { createInboxReader } from './inboxReader.js'
import { MessageRealtimeContext } from './messageRealtimeContext.js'

export function useMessageReader(reader) {
  const state = useSyncExternalStore(reader.subscribe, reader.getSnapshot)
  useEffect(() => { void reader.start(); return () => reader.dispose() }, [reader])
  return state
}

export function useMessageInbox(service) {
  const reader = useMemo(() => createInboxReader((page, signal) => service.inbox(page ?? 1, signal), row => row.conversation_id), [service])
  const state = useMessageReader(reader)
  const realtime = useContext(MessageRealtimeContext)
  useEffect(() => realtime?.listen(event => event.kind !== 'receipts' && reader.synchronize()), [realtime, reader])
  return { state, reader }
}
