import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.js'
import Icon from '../../components/ui/Icon.jsx'
import PostCollection from '../feed/PostCollection.jsx'
import { createSavedPostsService } from './savedService.js'

export default function SavedPostsPage() {
  const { user, request } = useAuth()
  const service = useMemo(() => createSavedPostsService({ request }), [request])
  return <div className="saved-page">
    <header className="feed-intro">
      <span className="saved-page-icon" aria-hidden="true"><Icon name="bookmark" size={26} /></span>
      <h1>Bài viết đã lưu</h1>
      <p>Giữ lại những câu chuyện bạn muốn đọc sau.</p>
      <Link className="saved-feed-link" to="/feed" aria-label="Ghé bảng tin">Ghé bảng tin <Icon name="arrow" size={19} /></Link>
    </header>
    {user?.user_id ? <PostCollection key={user.user_id} service={service} user={user} savedOnly heading="Bộ sưu tập của bạn"
      emptyMessage={<>Bạn chưa có bài viết đã lưu còn khả dụng. <Link to="/feed">Khám phá bảng tin</Link> rồi nhấn Lưu ở bài viết bạn thích.</>} />
      : <p>Tài khoản cần có hồ sơ người dùng để lưu bài viết.</p>}
  </div>
}
