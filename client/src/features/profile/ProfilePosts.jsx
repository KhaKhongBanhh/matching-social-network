import { useMemo } from 'react'
import { useAuth } from '../auth/useAuth.js'
import PostCollection from '../feed/PostCollection.jsx'
import { feedDrafts } from '../feed/feedRuntime.js'
import { createProfilePostsService } from '../feed/profilePostsService.js'

export default function ProfilePosts({ userId }) {
  const { user, request } = useAuth()
  const service = useMemo(() => createProfilePostsService({ request }, userId), [request, userId])
  const composerDraft = user.user_id === userId ? feedDrafts.forUser(user.user_id) : undefined
  return <PostCollection key={`${user.user_id}:${userId}`} service={service} user={user} composerDraft={composerDraft} />
}
