import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import Avatar from '../../components/ui/Avatar.jsx'
import { useAuth } from '../auth/useAuth.js'
import { createFriendsService } from '../friends/friendsService.js'
import { createGroupController, createGroupService } from './groupCreation.js'
import { groupDraftFor } from './groupRuntime.js'
import './messages.css'

function GroupForm({ userId, request }) {
  const navigate = useNavigate()
  const draft = useMemo(() => groupDraftFor(userId), [userId])
  const state = useSyncExternalStore(draft.subscribe, draft.getSnapshot)
  const controller = useMemo(() => createGroupController(createGroupService(request, userId), draft), [request, userId, draft])
  const friends = useMemo(() => createFriendsService({ request }, userId), [request, userId])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState({ query: '', page: 1, attempt: 0 })
  const [list, setList] = useState({ items: [], loading: true, error: null, more: false })
  const locked = state.busy || Boolean(state.pending)
  useEffect(() => { controller.activate(); return () => controller.dispose() }, [controller])
  useEffect(() => {
    const abort = new AbortController()
    friends.list('friends', { query: filter.query, page: filter.page, signal: abort.signal }).then(result => {
      if (!abort.signal.aborted) setList({ items: result.items, loading: false, error: null, more: result.meta.has_next })
    }).catch(error => { if (!abort.signal.aborted) setList({ items: [], loading: false, error, more: false }) })
    return () => abort.abort()
  }, [friends, filter])
  function load(next) { setList({ items: [], loading: true, error: null, more: false }); setFilter(next) }
  async function submit(event) {
    event.preventDefault()
    const path = await controller.submit()
    if (path) navigate(path)
  }
  return <section className="messages-page group-create">
    <Link to="/messages">← Về hộp thư</Link><h1>Tạo nhóm chat</h1>
    <form onSubmit={submit} aria-busy={state.busy}>
      <label htmlFor="group-name">Tên nhóm (tùy chọn)</label>
      <input id="group-name" value={state.name} disabled={locked} onChange={event => draft.set({ name: event.target.value })} />
      <p>Chọn 2–49 người bạn để tạo nhóm cùng bạn.</p>
      <ul className="group-selected">{state.selected.map(user => <li key={user.user_id}><span>{user.full_name}</span>
        <Button variant="secondary" disabled={locked} onClick={() => draft.set({ selected: state.selected.filter(row => row.user_id !== user.user_id) })}>Bỏ chọn {user.full_name}</Button></li>)}</ul>
      <p role="status">Đã chọn {state.selected.length} người</p>
      {state.error && <p className="feed-error" role="alert">{state.error}</p>}
      <Button type="submit" disabled={state.busy}>{state.busy ? 'Đang tạo nhóm…' : state.pending ? 'Thử lại cùng yêu cầu' : 'Tạo nhóm'}</Button>
      {state.pending && <p>Yêu cầu trước đang chờ xác nhận. Giữ nguyên lựa chọn để thử lại.</p>}
    </form>
    <form onSubmit={event => { event.preventDefault(); load({ query: query.trim(), page: 1, attempt: filter.attempt + 1 }) }}>
      <label htmlFor="group-friends">Tìm trong bạn bè</label><input id="group-friends" value={query} onChange={event => setQuery(event.target.value)} />
      <Button type="submit">Tìm bạn</Button>
    </form>
    {list.loading && <p role="status">Đang tải bạn bè…</p>}
    {list.error && <div role="alert">Chưa tải được bạn bè. <Button onClick={() => load({ ...filter, attempt: filter.attempt + 1 })}>Thử lại</Button></div>}
    {!list.loading && !list.error && !list.items.length && <p>Không có bạn bè phù hợp.</p>}
    <ul className="group-candidates">{list.items.map(({ user }) => <li key={user.user_id}>
      <Avatar name={user.full_name} url={user.avatar_url} /><label><input type="checkbox"
        checked={state.selected.some(row => row.user_id === user.user_id)} disabled={locked}
        onChange={event => {
          if (event.target.checked && state.selected.length >= 49) { draft.set({ error: 'Tối đa 49 người bạn.' }); return }
          draft.set({ selected: event.target.checked ? [...state.selected, user] : state.selected.filter(row => row.user_id !== user.user_id), error: null })
        }} />{user.full_name}</label></li>)}</ul>
    <div className="group-pagination"><Button variant="secondary" disabled={list.loading || filter.page === 1} onClick={() => load({ ...filter, page: filter.page - 1 })}>Trang trước</Button>
      <span>Trang {filter.page}</span><Button variant="secondary" disabled={list.loading || !list.more} onClick={() => load({ ...filter, page: filter.page + 1 })}>Trang sau</Button></div>
  </section>
}
export default function CreateGroupPage() {
  const { user, request } = useAuth()
  return user?.user_id ? <GroupForm key={user.user_id} userId={user.user_id} request={request} /> : null
}
