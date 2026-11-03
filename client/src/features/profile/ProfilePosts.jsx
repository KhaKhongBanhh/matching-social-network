import { useMemo } from 'react'
import { useAuth } from '../auth/useAuth.js'
import PostCollection from '../feed/PostCollection.jsx'
import { createProfilePostsService } from '../feed/profilePostsService.js'

export default function ProfilePosts({ userId }) {
  const { user, request } = useAuth()
  const service = useMemo(() => createProfilePostsService({ request }, userId), [request, userId])
  return <PostCollection key={`${user.user_id}:${userId}`} service={service} user={user} />
}
