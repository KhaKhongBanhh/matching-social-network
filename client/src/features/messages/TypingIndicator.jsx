import { useContext, useSyncExternalStore } from 'react'
import { MessageRealtimeContext } from './messageRealtimeContext.js'
const noSubscription = () => () => {}
export default function TypingIndicator({ id, viewerId, detail }) {
  const realtime = useContext(MessageRealtimeContext)
  const key = useSyncExternalStore(realtime?.listenTyping || noSubscription,
    () => JSON.stringify(realtime?.typingUsers(id) || []))
  const ids = JSON.parse(key).filter(userId => userId !== viewerId)
  const members = detail?.members?.filter(member => ids.includes(member.user_id)) || []
  let text = ''
  if (members.length) text = detail.type === 'DIRECT' ? 'Đang nhập…'
    : `${members.slice(0, 2).map(member => member.full_name).join(', ')}${members.length > 2 ? ` và ${members.length - 2} người khác` : ''} đang nhập…`
  return <div className="typing-indicator" role="status" aria-live="polite">{text}</div>
}
