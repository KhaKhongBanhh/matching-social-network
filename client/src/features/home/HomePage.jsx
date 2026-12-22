import { useEffect, useMemo, useState } from 'react'
import Avatar from '../../components/ui/Avatar.jsx'
import { resolveMediaUrl } from '../../services/mediaUrl.js'
import { postPath } from '../../services/postPath.js'
import { userProfilePath } from '../../services/userProfilePath.js'
import { postService } from '../feed/feedRuntime.js'
import { createFriendsService } from '../friends/friendsService.js'
import { createMessageService, messagePath } from '../messages/messageService.js'
import { useMessageInbox } from '../messages/useMessageReader.js'
import { InboxConversationContent } from '../messages/MessagesPage.jsx'

import { Link } from 'react-router-dom'
import Icon from '../../components/ui/Icon.jsx'
import { useAuth } from '../auth/useAuth.js'
import './home.css'

const spaces = [
  { to: '/feed', icon: 'feed', color: 'orange', label: '01 / CHIA SẺ', title: 'Chuyện của mỗi ngày', text: 'Một bức ảnh, một suy nghĩ, một điều bạn muốn kể.' },
  { to: '/friends', icon: 'people', color: 'green', label: '02 / KẾT NỐI', title: 'Thêm một người bạn', text: 'Tìm thấy nhau qua những điều cả hai cùng quan tâm.' },
  { to: '/dating', icon: 'heart', color: 'pink', label: '03 / GẶP GỠ', title: 'Biết đâu, là một nửa', text: 'Dành chỗ cho những cuộc gặp gỡ thật sự có ý nghĩa.' },
]

export default function HomePage() {
  const { status, user } = useAuth()
  const signedIn = status === 'authenticated'
  const firstName = user?.full_name?.trim().split(/\s+/).at(-1)
  if (signedIn && user?.user_id) return <Overview key={user.user_id} user={user} firstName={firstName} />
  return <div className="home-page">
    <div className="page-intro home-intro"><div><p className="eyebrow">MỖI KẾT NỐI, MỘT CÂU CHUYỆN</p><h1>{signedIn && firstName ? `Chào ${firstName}, mừng bạn ghé qua.` : 'Rất vui vì có bạn ở đây.'}</h1></div><span className="home-intro-note">Một nơi để là chính mình.</span></div>
    <section className="welcome-banner" aria-labelledby="welcome-title">
      <div className="welcome-copy"><span className="banner-label"><span /> KẾT NỐI THEO CÁCH CỦA BẠN</span>
        <h2 id="welcome-title">Chậm lại một chút.<br />Gần nhau <em>hơn.</em></h2>
        <p>Chia sẻ điều bạn yêu thích, gặp những người đồng điệu và để mỗi ngày có thêm một câu chuyện mới.</p>
        <div className="home-hero-actions"><Link to={signedIn ? '/feed' : '/register'} className="button home-hero-primary">{signedIn ? 'Ghé bảng tin' : 'Bắt đầu câu chuyện'} <Icon name="arrow" size={18} /></Link><Link to={signedIn ? '/friends' : '/login'} className="home-hero-secondary">{signedIn ? 'Tìm một người bạn' : 'Tôi đã có tài khoản'}<Icon name="arrow" size={16} /></Link></div>
        <span className="banner-footnote">Những điều ý nghĩa bắt đầu từ một lời chào.</span>
      </div>
      <div className="connection-art" aria-hidden="true">
        <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
        <span className="art-spark"><Icon name="spark" size={34} /></span><span className="art-dot" />
        <div className="art-bubble bubble-hello">Chào bạn!<span>rất vui được gặp bạn.</span></div>
        <div className="art-heart"><Icon name="heart" size={51} /></div>
        <div className="art-bubble bubble-common"><span>CÓ MỘT ĐIỂM CHUNG</span><strong>Cùng thích những<br />điều giản dị.</strong><div className="interest-chips"><i>Âm nhạc</i><i>Cà phê</i><i>Đi dạo</i></div></div>
        <span className="art-caption">TỪ XA LẠ THÀNH THÂN QUEN.</span>
      </div>
    </section>
    <section className="spaces-section" aria-labelledby="spaces-title">
      <div className="section-heading"><div><p className="eyebrow">MỘT NƠI, NHIỀU CÁCH KẾT NỐI</p><h2 id="spaces-title">Bạn muốn bắt đầu từ đâu?</h2></div><span className="section-note">Theo nhịp của riêng bạn.</span></div>
      <div className="space-grid">{spaces.map(space => <Link key={space.to} to={space.to} className={`space-card space-card--${space.color}`}>
        <div className="space-card-top"><span className="space-icon"><Icon name={space.icon} size={26} /></span><Icon name="arrow" size={21} /></div>
        <span className="space-label">{space.label}</span><h3>{space.title}</h3><p>{space.text}</p>
        <span className="space-card-action">{space.to === '/feed' ? 'Mở bảng tin' : space.to === '/friends' ? 'Khám phá kết nối' : 'Ghé không gian hẹn hò'} <Icon name="arrow" size={16} /></span>
      </Link>)}</div>
    </section>
    <section className="bottom-note"><span className="note-icon"><Icon name="message" size={23} /></span><div><h2>Không cần một lời mở đầu hoàn hảo.</h2><p>Đôi khi, một câu “chào bạn” là đủ để bắt đầu.</p></div><Link to="/messages" className="text-link">Ghé không gian trò chuyện <Icon name="arrow" size={18} /></Link></section>
  </div>
}

function Heading({ title, to }) {
  return <div className="line"><h2>{title}</h2><Link className="quiet" to={to} aria-label={`Xem tất cả · ${title}`}>Xem tất cả <Icon name="arrow" size={15} /></Link></div>
}

function LatestPost({ post }) {
  const photo = post.media?.find(item => item.type === 'IMAGE')
  const src = resolveMediaUrl(photo?.url, import.meta.env.VITE_API_BASE_URL || '/api')
  const name = post.author?.full_name || 'Thành viên'
  const [failed, setFailed] = useState(false)
  return <Link className="story" to={postPath(post.post_id) || '/feed'} state={{ from: '/' }}>
    {src && !failed && <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />}
    <div className="caption">
      <div className="by"><Avatar name={name} url={post.author?.avatar_url} /><b>{name}</b>
        {Number.isFinite(Date.parse(post.created_at)) && <time dateTime={post.created_at}>{new Date(post.created_at).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}</time>}
      </div>
      <h3>{post.content?.trim() || (photo ? 'Bài viết có ảnh' : 'Bài viết mới')}</h3>
      <span>Đọc bài viết <Icon name="arrow" size={16} /></span>
    </div>
  </Link>
}

function Overview({ user, firstName }) {
  const { request } = useAuth()
  const viewer = user.user_id
  const messages = useMemo(() => createMessageService({ request }), [request])
  const { state } = useMessageInbox(messages)
  const [posts, setPosts] = useState(null)
  const [people, setPeople] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    postService.getFeed({ limit: 1, signal })
      .then(result => { if (!signal.aborted) setPosts(result.posts) })
      .catch(() => { if (!signal.aborted) setPosts(false) })
    createFriendsService({ request }, viewer).list('suggestions', { limit: 3, signal })
      .then(result => { if (!signal.aborted) setPeople(result.items) })
      .catch(() => { if (!signal.aborted) setPeople(false) })
    return () => controller.abort()
  }, [request, viewer])

  return <div className="home-page overview">
    <header><h1>Chào {firstName || 'bạn'}!</h1><div className="acts">
      <Link to="/saved" aria-label="Đã lưu" className="quiet"><Icon name="bookmark" size={18} />Đã lưu</Link>
      <Link to="/feed" state={{ compose: true }} className="solid"><Icon name="compose" size={18} />Viết bài</Link>
    </div></header>
    <div className="hub">
      <div className="col">
        <section className="spot"><Heading title="Mới trên bảng tin" to="/feed" />
          {posts?.length ? <LatestPost post={posts[0]} /> :
            <Link className="story" to="/feed"><div className="caption"><h3>{posts === null ? 'Đang tải…' : posts ? 'Chưa có bài viết mới' : 'Chưa tải được bài viết'}</h3>Ghé bảng tin →</div></Link>}
        </section>
        <section className="match"><div><h2><Icon name="heart" size={23} /> Hẹn hò</h2><p>Khám phá những người cùng sở thích với bạn.</p></div>
          <Link className="white" to="/dating">Khám phá <Icon name="arrow" size={16} /></Link><i /></section>
      </div>
      <div className="col">
        <section className="box"><Heading title="Tin nhắn" to="/messages" />
          {state.error ? <p>Chưa tải được tin nhắn.</p> : state.items.length ? state.items.slice(0, 3).map(row =>
            <Link className="person" key={row.conversation_id} to={messagePath(row.conversation_id)}><InboxConversationContent row={row} viewerId={viewer} /></Link>
          ) : <p>{state.status === 'ready' ? 'Chưa có cuộc trò chuyện.' : 'Đang tải…'}</p>}
        </section>
        <section className="box"><Heading title="Có thể bạn quen" to="/friends?tab=suggestions" />
          {people?.length ? people.map(({ user: person, mutualFriendCount }) =>
            <Link className="person" key={person.user_id} to={userProfilePath(person.user_id, viewer) || '/friends'}>
              <Avatar name={person.full_name} url={person.avatar_url} />
              <div><b>{person.full_name}</b><p>{mutualFriendCount ? `${mutualFriendCount} bạn chung` : 'Xem hồ sơ'}</p></div><Icon name="arrow" size={18} />
            </Link>
          ) : <p>{people === null ? 'Đang tải…' : people ? 'Chưa có gợi ý mới.' : 'Chưa tải được gợi ý.'}</p>}
          <Link className="quiet" to="/friends">Bạn bè <Icon name="arrow" size={15} /></Link>
        </section>
      </div>
    </div>
  </div>
}
