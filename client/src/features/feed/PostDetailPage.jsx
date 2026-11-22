import { useMemo } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.js'
import { postPath, postReturnPath } from '../../services/postPath.js'
import { createPostDetailService } from './postDetailService.js'
import PostCollection from './PostCollection.jsx'

function Detail({ id, user, request }) {
  const service = useMemo(() => createPostDetailService({ request }, id), [request, id])
  return <PostCollection service={service} user={user} single />
}

export default function PostDetailPage() {
  const { postId } = useParams(), { user, request } = useAuth(), location = useLocation()
  return <section className="profile-page post-detail-page">
    <p className="eyebrow">CÂU CHUYỆN ĐƯỢC CHIA SẺ</p><h1>Chi tiết bài viết</h1>
    <Link className="text-link" to={postReturnPath(location.state?.from)}>Quay lại danh sách</Link>
    {user?.user_id && postPath(postId) ? <Detail key={`${user.user_id}:${postId}`} id={postId} user={user} request={request} /> : <p role="alert">Không tìm thấy bài viết.</p>}
  </section>
}
