import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { postPath } from '../../services/postPath.js'
import Avatar from '../../components/ui/Avatar.jsx'
import UserProfileLink from '../../components/ui/UserProfileLink.jsx'
import Icon from '../../components/ui/Icon.jsx'
import Button from '../../components/ui/Button.jsx'
import { resolveMediaUrl } from '../../services/mediaUrl.js'
import { VISIBILITIES } from './postValidation.js'
import CommentsSection from '../comments/CommentsSection.jsx'
import PostActions from './PostActions.jsx'
import { currentAuthor } from '../../services/currentAuthor.js'

function MediaItem({ media, author, index }) {
  const [failed, setFailed] = useState(false)
  const url = resolveMediaUrl(media.url, import.meta.env.VITE_API_BASE_URL || '/api')
  if (!url || failed) return <div className="post-media-missing"><Icon name="image" /><span>Không tải được ảnh/video.</span></div>
  if (media.type === 'VIDEO') return <video src={url} controls preload="metadata" onError={() => setFailed(true)} aria-label={`Video ${index + 1} của ${author}`} />
  return <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Mở ảnh ${index + 1} của ${author}`}><img src={url} loading="lazy" alt={`Ảnh ${index + 1} trong bài viết của ${author}`} onError={() => setFailed(true)} /></a>
}

export default function PostCard({ post, busy, error, uncertain, onLike, onReconcile, user, feedStore }) {
  const location = useLocation(), detailPath = postPath(post.post_id)
  const author = currentAuthor(post.author, post.user_id, user)
  const name = author.full_name || 'Người dùng'
  const [expanded, setExpanded] = useState(false)
  const content = post.content || ''
  const longContent = content.length > 650
  const date = new Date(post.created_at)
  const validDate = Number.isFinite(date.getTime())
  const label = validDate ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date) : 'Không rõ thời gian'
  const liked = post.my_reaction === 'LIKE'
  return <article className="post-card" aria-label={`Bài viết của ${name}`}>
    <header className="post-header"><UserProfileLink userId={post.user_id} viewerId={user.user_id} className="user-profile-avatar-link" aria-label={`Xem hồ sơ ${name}`}><Avatar url={author.avatar_url} name={name} /></UserProfileLink><div className="post-author"><h3><UserProfileLink userId={post.user_id} viewerId={user.user_id}>{name}</UserProfileLink></h3><div className="post-byline">{detailPath && location.pathname !== detailPath ? <Link to={detailPath} state={{ from: location.pathname + location.search }} aria-label={`Xem bài viết đăng lúc ${label}`}><time dateTime={validDate ? date.toISOString() : undefined}>{label}</time></Link> : <time dateTime={validDate ? date.toISOString() : undefined}>{label}</time>}<span aria-hidden="true">·</span><span><Icon name={post.visibility === 'PRIVATE' ? 'lock' : post.visibility === 'FRIENDS' ? 'people' : 'globe'} size={13} />{VISIBILITIES[post.visibility] || 'Không rõ quyền xem'}</span></div></div>{post.user_id === user.user_id && <PostActions post={post} user={user} store={feedStore} busy={busy} />}</header>
    {content && <div className="post-content"><p>{longContent && !expanded ? `${content.slice(0, 650)}…` : content}</p>{longContent && <button type="button" className="text-link" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'Thu gọn' : 'Đọc tiếp'}</button>}</div>}
    {post.media?.length > 0 && <div className={`post-media-grid${post.media.length === 1 ? ' single-media' : ''}`}>{post.media.map((media, index) => <MediaItem key={media.media_id || index} media={media} author={name} index={index} />)}</div>}
    <div className="post-statistics"><span><Icon name="heart" size={15} />{post.reactions_count?.total || 0} cảm xúc</span><span>{post.comments_count || 0} bình luận · {post.shares_count || 0} chia sẻ</span></div>
    <CommentsSection defaultOpen={location.pathname === detailPath} postId={post.post_id} count={post.comments_count || 0} user={user} feedStore={feedStore}
      actionError={error && <div className="feed-error post-error" role="alert"><p>{error.message}</p>{uncertain && <><p>Chưa rõ thao tác đã được lưu hay chưa. Hãy đọc lại trạng thái trước khi thích tiếp.</p><Button variant="secondary" disabled={busy} onClick={onReconcile}>Kiểm tra trạng thái</Button></>}</div>}>
      <button type="button" className={`like-button${liked ? ' is-liked' : ''}`} aria-pressed={liked} disabled={busy || uncertain || feedStore.getSnapshot().postActionUncertain[post.post_id]} onClick={onLike}><Icon name="thumb" size={18} />{busy ? 'Đang cập nhật…' : liked ? 'Đã thích' : 'Thích'}</button>
    </CommentsSection>
  </article>
}
