import Icon from '../../components/ui/Icon.jsx'
import { useMemo } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.js'
import { postPath, postReturnPath } from '../../services/postPath.js'
import { createPostDetailService } from './postDetailService.js'
import PostCollection from './PostCollection.jsx'

function Detail({ id, user, request, title }) {
  const service = useMemo(() => createPostDetailService({ request }, id), [request, id])
  return <PostCollection service={service} user={user} detailTitle={title} single />
}

export default function PostDetailPage() {
  const { postId } = useParams(), { user, request } = useAuth(), location = useLocation()
  const from = location.state?.from
  const back = from === '/' ? '/' : postReturnPath(from)
  const title = <>
    <Link className="text-link" to={back} aria-label="Quay lại danh sách" title="Quay lại"><Icon name="back" size={20} /></Link>
    <h1>Chi tiết bài viết</h1>
  </>
  return <section className="post-detail-page">
    {user?.user_id && postPath(postId)
      ? <Detail key={`${user.user_id}:${postId}`} id={postId} user={user} request={request} title={title} />
      : <><header className="detail-toolbar">{title}</header><p role="alert">Không tìm thấy bài viết.</p></>}
  </section>
}
