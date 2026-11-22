import { useEffect, useMemo } from 'react'
import { useAuth } from '../auth/useAuth.js'
import { createSavedService } from './savedService.js'
import { createSavedStore } from './savedStore.js'

import { SavedContext } from './savedContext.js'

function Workspace({ request, children }) {
  const store = useMemo(() => createSavedStore(createSavedService({ request })), [request])
  useEffect(() => { store.start(); return () => store.dispose() }, [store])
  return <SavedContext.Provider value={store}>{children}</SavedContext.Provider>
}
export default function SavedProvider({ children }) {
  const { user, request, status } = useAuth()
  return status === 'authenticated' && user?.user_id
    ? <Workspace key={user.user_id} request={request}>{children}</Workspace>
    : <SavedContext.Provider value={null}>{children}</SavedContext.Provider>
}
