import { useEffect, useId, useMemo, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { useAuth } from '../auth/useAuth.js'
import { canStartDirectMessage, createDirectConversationService } from './directConversationService.js'
import { createDirectConversationOpener } from './directConversationOpener.js'
import './direct-message.css'

function DirectMessageAction({ viewerId, targetId, name, request, disabled }) {
  const navigate = useNavigate(), errorId = useId()
  const opener = useMemo(() => createDirectConversationOpener(createDirectConversationService({ request }), viewerId, targetId), [request, viewerId, targetId])
  const state = useSyncExternalStore(opener.subscribe, opener.getSnapshot)
  useEffect(() => { opener.activate(); return () => opener.dispose() }, [opener])
  async function open() {
    if (disabled) return
    const path = await opener.open()
    if (path) navigate(path)
  }
  return <div className={`direct-message-action${state.error ? ' direct-message-action--error' : ''}`} aria-busy={state.opening}>
    <Button variant="secondary" disabled={disabled || state.opening} onClick={open}
      aria-label={`Nhắn tin với ${name}`} aria-describedby={state.error ? errorId : undefined}>
      <Icon name="message" size={16} />{state.opening ? 'Đang mở…' : 'Nhắn tin'}
    </Button>
    {state.error && <p id={errorId} className="direct-message-error" role="alert">{state.error}</p>}
  </div>
}

export default function StartDirectMessageButton({ targetId, name, relationship, disabled = false }) {
  const { user, request, status } = useAuth()
  if (status !== 'authenticated' || !canStartDirectMessage(user?.user_id, targetId, relationship)) return null
  return <DirectMessageAction key={`${user.user_id}:${targetId}`} viewerId={user.user_id} targetId={targetId} name={name} request={request} disabled={disabled} />
}
