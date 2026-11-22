import { useEffect, useMemo } from 'react'
import { useAuth } from '../auth/useAuth.js'
import { createMessageService } from '../messages/messageService.js'
import { createPostService } from '../feed/postService.js'
import { createPostShareRegistry } from './postShare.js'
import { ShareContext } from './shareContext.js'

function Workspace({ request, userId, children }) {
  const registry = useMemo(() => createPostShareRegistry({ messages: createMessageService({ request }), posts: createPostService({ request }), userId, origin: window.location.origin }), [request, userId])
  useEffect(() => () => registry.dispose(), [registry])
  return <ShareContext.Provider value={registry}>{children}</ShareContext.Provider>
}
export default function ShareProvider({ children }) {
  const { user, status, request } = useAuth()
  return status === 'authenticated' && user?.user_id
    ? <Workspace key={user.user_id} userId={user.user_id} request={request}>{children}</Workspace>
    : <ShareContext.Provider value={null}>{children}</ShareContext.Provider>
}
