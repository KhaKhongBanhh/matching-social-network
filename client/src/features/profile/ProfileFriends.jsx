import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Avatar from '../../components/ui/Avatar.jsx'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import UserProfileLink from '../../components/ui/UserProfileLink.jsx'
import { useAuth } from '../auth/useAuth.js'
import { createFriendsService } from '../friends/friendsService.js'

const initialView = { users: [], meta: null, loading: true, error: null }

export default function ProfileFriends({ userId }) {
  const { request, user } = useAuth()
  const viewerId = user.user_id
  const [name, setName] = useState('')
  const [read, setRead] = useState({ query: '', page: 1 })
  const [view, setView] = useState(initialView)

  useEffect(() => {
    const controller = new AbortController()
    const { query, page } = read
    const service = createFriendsService({ request }, viewerId)
    service.listProfileFriends(userId, { query, page, signal: controller.signal }).then(({ users, meta }) => {
      if (controller.signal.aborted) return
      setView(previous => {
        const byId = new Map((page > 1 ? previous.users : []).map(friend => [friend.user_id, friend]))
        for (const friend of users) byId.set(friend.user_id, friend)
        return { users: [...byId.values()], meta, loading: false, error: null }
      })
    }).catch(error => {
      if (controller.signal.aborted) return
      const denied = error.status === 403 || error.status === 404
      setView(previous => ({ ...(denied ? initialView : previous), loading: false, error }))
    })
    return () => controller.abort()
  }, [read, request, userId, viewerId])

  function search(event) {
    event.preventDefault()
    const query = name.trim()
    if (query === read.query && (view.loading || !view.error)) return
    setView(initialView)
    setRead({ query, page: 1 })
  }

  function load(page) {
    setView(previous => ({ ...previous, loading: true, error: null }))
    setRead({ query: read.query, page })
  }

  const denied = view.error?.status === 403 || view.error?.status === 404
  return <section className="profile-friends my-profile-card" aria-labelledby="profile-friends-title">
    <header className="profile-friends-header">
      <h2 id="profile-friends-title">Bạn bè</h2>
      {userId === viewerId && <Link to="/friends" className="button button--secondary">Quản lý bạn bè</Link>}
    </header>
    {!denied && <form className="profile-friends-search" role="search" aria-label="Tìm trong danh sách bạn bè" onSubmit={search}>
      <input type="search" aria-label="Tìm theo tên" placeholder="Tìm theo tên" maxLength={100} value={name} onChange={event => setName(event.target.value)} />
      <Button variant="secondary" type="submit"><Icon name="search" size={16} />Tìm</Button>
    </form>}
    {view.loading && read.page === 1 && <p className="profile-friends-message" role="status">Đang tải bạn bè…</p>}
    {view.error && <p className="profile-friends-message" role={denied ? 'status' : 'alert'}>
      {view.error.status === 403 ? 'Danh sách bạn bè chỉ hiển thị với người có quyền xem.'
        : view.error.status === 404 ? 'Hồ sơ này hiện không khả dụng.'
          : 'Chưa tải được danh sách bạn bè. Vui lòng thử lại.'}
    </p>}
    {!view.loading && !view.error && <p className="profile-friends-message" role="status">
      {view.meta.total_items ? `${view.meta.total_items} ${read.query ? 'kết quả' : 'người bạn'}`
        : read.query ? 'Không tìm thấy bạn bè có tên phù hợp.' : 'Chưa có bạn bè để hiển thị.'}
    </p>}
    {view.users.length > 0 && <ul className="profile-friends-grid">
      {view.users.map(friend => <li key={friend.user_id}>
        <UserProfileLink userId={friend.user_id} viewerId={viewerId} className="profile-friend">
          <Avatar url={friend.avatar_url} name={friend.full_name} />
          <span>{friend.full_name}</span>
        </UserProfileLink>
      </li>)}
    </ul>}
    {!denied && (view.meta?.has_next || view.error) && <div className="profile-friends-more">
      <Button variant="secondary" disabled={view.loading} onClick={() => load(view.error ? read.page : read.page + 1)}>
        {view.loading ? 'Đang tải…' : view.error ? 'Thử lại' : 'Xem thêm'}
      </Button>
    </div>}
  </section>
}
