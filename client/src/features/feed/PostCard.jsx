import { useCallback, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { postPath } from '../../services/postPath.js'
import Avatar from '../../components/ui/Avatar.jsx'
import ReportButton from '../safety/ReportButton.jsx'
import UserProfileLink from '../../components/ui/UserProfileLink.jsx'
import Icon from '../../components/ui/Icon.jsx'
import Button from '../../components/ui/Button.jsx'
import { resolveMediaUrl } from '../../services/mediaUrl.js'
import { VISIBILITIES } from './postValidation.js'
import CommentsSection from '../comments/CommentsSection.jsx'
import PostActions from './PostActions.jsx'
import { currentAuthor } from '../../services/currentAuthor.js'
import SavePostButton from '../saved/SavePostButton.jsx'
import PostShareButton from '../sharing/PostShareButton.jsx'
import PostPhotoTrigger from '../photos/PostPhotoTrigger.jsx'
import PostReactionButton from './PostReactionButton.jsx'
import ReactionSummary from './ReactionSummary.jsx'
import { usePostReactionUpdates } from '../reactions/usePostReactionUpdates.js'
import MusicPlayer from '../music/MusicPlayer.jsx'

function MediaItem({ media, author, index, postId }) {
  const [failed, setFailed] = useState(false)
  const url = resolveMediaUrl(media.url, import.meta.env.VITE_API_BASE_URL || '/api')
  const missing = <span className="post-media-missing"><Icon name="image" /><span>Không tải được ảnh/video.</span></span>
  if (media.type === 'VIDEO') return !url || failed ? missing : <video src={url} controls preload="metadata" onError={() => setFailed(true)} aria-label={`Video ${index + 1} của ${author}`} />
  return <PostPhotoTrigger className="post-photo-trigger" postId={postId} mediaId={media.media_id} mediaIndex={index} title={`Mở ảnh ${index + 1} của ${author}`}>
    {!url || failed ? missing : <img src={url} loading="lazy" alt={`Ảnh ${index + 1} trong bài viết của ${author}`} onError={() => setFailed(true)} />}
  </PostPhotoTrigger>
}

export default function PostCard({ post, busy, error, uncertain, onReact, onReconcile, user, feedStore }) {
  const location = useLocation()
  const detailPath = postPath(post.post_id)
  const onDetailPage = location.pathname.replace(/\/+$/, '') === detailPath
  const returnPath = location.pathname + location.search
  const author = currentAuthor(post.author, post.user_id, user)
  const name = author.full_name || 'Người dùng'
  const [expanded, setExpanded] = useState(false)
  const card = useRef(null)
  const receiveReactions = useCallback(event => feedStore.syncReactions(post.post_id, event), [feedStore, post.post_id])
  usePostReactionUpdates(post.post_id, receiveReactions, card)
  const content = post.content || ''
  const longContent = content.length > 650
  const date = new Date(post.created_at)
  const validDate = Number.isFinite(date.getTime())
  const label = validDate ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date) : 'Không rõ thời gian'
  const timestamp = <time dateTime={validDate ? date.toISOString() : undefined}>{label}</time>
  const visibilityIcon = { PRIVATE: 'lock', FRIENDS: 'people', PUBLIC: 'globe' }[post.visibility] || 'eye'
  const media = post.media || []
  const hasMoreMedia = detailPath && !onDetailPage && media.length > 4
  const visibleMedia = hasMoreMedia ? media.slice(0, 4) : media

  const postContent = <>
    <header className="post-header">
      <UserProfileLink userId={post.user_id} viewerId={user.user_id} className="user-profile-avatar-link" aria-label={`Xem hồ sơ ${name}`}>
        <Avatar url={author.avatar_url} name={name} />
      </UserProfileLink>
      <div className="post-author">
        <h3><UserProfileLink userId={post.user_id} viewerId={user.user_id}>{name}</UserProfileLink></h3>
        <div className="post-byline">
          {detailPath && !onDetailPage ? <Link to={detailPath} state={{ from: returnPath }} aria-label={`Xem bài viết đăng lúc ${label}`}>{timestamp}</Link> : timestamp}
          <span className="post-visibility"><Icon name={visibilityIcon} size={13} />{VISIBILITIES[post.visibility] || 'Không rõ quyền xem'}</span>
        </div>
      </div>
      {post.user_id === user.user_id && <PostActions post={post} user={user} store={feedStore} busy={busy} />}
      {post.user_id !== user.user_id && <ReportButton targetType="POST" targetId={post.post_id} title="Báo cáo bài viết" compact />}
    </header>
    {post.music && <MusicPlayer key={`${post.music.track_id}:${post.music.start}:${post.music.clip_duration}`} music={post.music} />}
    {content && <div className="post-content">
      <p>{longContent && !expanded ? `${content.slice(0, 650)}…` : content}</p>
      {longContent && <button type="button" className="text-link" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'Thu gọn' : 'Đọc tiếp'}</button>}
    </div>}
    {visibleMedia.length > 0 && <div className="post-media">
      <div className="post-media-grid" data-count={visibleMedia.length}>
        {visibleMedia.map((item, index) => <MediaItem key={`${item.media_id || index}:${item.url}`} media={item} author={name} index={index} postId={post.post_id} />)}
      </div>
      {hasMoreMedia && <Link className="post-media-more text-link" to={detailPath} state={{ from: returnPath }}>
        <Icon name="image" size={16} />Xem đủ {media.length} ảnh/video<Icon name="arrow" size={15} />
      </Link>}
    </div>}
    {post.shares_count > 0 && <p className="post-share-count">{post.shares_count} lượt chia sẻ</p>}
    <ReactionSummary summary={post.reactions_count} postId={post.post_id} viewerId={user.user_id} />
  </>
  return <article ref={card} className={onDetailPage ? 'detail-layout' : 'post-card'} aria-label={`Bài viết của ${name}`}>
    {!onDetailPage && postContent}
    <CommentsSection detailContent={onDetailPage ? postContent : null} trailingAction={<><PostShareButton postId={post.post_id} userId={user.user_id} /><SavePostButton post={post} /></>} defaultOpen={onDetailPage} postId={post.post_id} count={post.comments_count || 0} user={user} feedStore={feedStore}
      actionError={error && <div className="feed-error post-error" role="alert"><p>{error.message}</p>{uncertain && <><p>Chưa rõ thao tác đã được lưu hay chưa. Hãy kiểm tra trạng thái trước khi đổi cảm xúc.</p><Button variant="secondary" disabled={busy} onClick={onReconcile}>Kiểm tra trạng thái</Button></>}</div>}>
      <PostReactionButton reaction={post.my_reaction} disabled={Boolean(busy || uncertain || feedStore.getSnapshot().postActionUncertain[post.post_id])} onReact={onReact} />
    </CommentsSection>
  </article>
}
