import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.js'
import Avatar from '../../components/ui/Avatar.jsx'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { friendsMemory } from './friendsRuntime.js'
import { createFriendsService, FRIEND_TABS } from './friendsService.js'
import { createFriendsStore } from './friendsStore.js'
import './friends.css'

function Filters({ tab, view, busy, store }) {
  const id = useId(), [query, setQuery] = useState(view.query), [sort, setSort] = useState(view.sort), [error, setError] = useState(null)
  if (!['friends', 'search'].includes(tab)) return null
  async function submit(event) {
    event.preventDefault(); setError(null)
    try { await store.filter(query, sort) } catch (problem) { setError(problem.message) }
  }
  return <form className="friend-filters" onSubmit={submit} aria-label={tab === 'search' ? 'Tìm người' : 'Lọc bạn bè'}>
    <div className="friend-query"><label htmlFor={`${id}-query`}>{tab === 'search' ? 'Tên hoặc tên tài khoản' : 'Tìm trong bạn bè'}</label><div><Icon name="search" size={18} /><input id={`${id}-query`} value={query} onChange={event => setQuery(event.target.value)} disabled={busy} placeholder={tab === 'search' ? 'Bạn muốn tìm ai?' : 'Nhập tên bạn bè…'} /></div></div>
    {tab === 'friends' && <div className="friend-sort"><label htmlFor={`${id}-sort`}>Sắp xếp</label><select id={`${id}-sort`} value={sort} disabled={busy} onChange={event => setSort(event.target.value)}><option value="recent">Kết bạn gần đây</option><option value="name">Theo tên</option></select></div>}
    <Button type="submit" variant="dark" disabled={busy}>{tab === 'search' ? 'Tìm người' : 'Áp dụng'}</Button>
    {error && <p className="friend-filter-error" role="alert">{error}</p>}
  </form>
}

function UnfriendDialog({ target, relationship, busy, error, uncertain, onCancel, onConfirm, onCheck }) {
  const dialog = useRef(null), keep = useRef(null), id = useId()
  useEffect(() => { const node = dialog.current; node.showModal(); keep.current?.focus(); return () => node.close() }, [])
  const changed = relationship.status !== 'FRIENDS' || relationship.friendship_id !== target.relationship.friendship_id
  return <dialog ref={dialog} className="friend-confirm" aria-labelledby={id} onCancel={event => { event.preventDefault(); if (!busy) onCancel() }}>
    <h2 id={id}>Hủy kết bạn với {target.user.full_name}?</h2>
    <p>Nếu muốn kết nối lại, bạn cần gửi một lời mời kết bạn mới.</p>
    {error && <p className="friend-error" role="alert">{error.message}</p>}
    {(uncertain || changed) && <div className="friend-error" role="alert"><p>{uncertain ? 'Chưa rõ thao tác đã hoàn tất hay chưa.' : 'Quan hệ với người này đã thay đổi.'} Hãy kiểm tra trạng thái mới nhất.</p><Button variant="secondary" disabled={busy} onClick={onCheck}>Kiểm tra trạng thái</Button></div>}
    <footer><Button ref={keep} variant="secondary" disabled={busy} onClick={onCancel}>Giữ lại</Button><Button variant="dark" disabled={busy || uncertain || changed} onClick={onConfirm}>{busy ? 'Đang xử lý…' : 'Hủy kết bạn'}</Button></footer>
  </dialog>
}

const labels = { NONE: 'Chưa kết nối', REQUEST_SENT: 'Đã gửi lời mời', REQUEST_RECEIVED: 'Đã gửi lời mời cho bạn', FRIENDS: 'Đã là bạn bè', UNAVAILABLE: 'Không thể kết nối với tài khoản này', BLOCKED: 'Bạn đã chặn người này', SELF: 'Tài khoản của bạn' }

function FriendCard({ item, relation, busy, error, uncertain, onAction, onUnfriend, onCheck }) {
  const { user } = item
  return <li><article className="friend-card" aria-label={user.full_name}>
    <div className="friend-person"><Avatar url={user.avatar_url} name={user.full_name} /><div><h2>{user.full_name}</h2>{user.username && <p className="friend-username">@{user.username}</p>}<p className="friend-relationship">{labels[relation.status]}</p></div></div>
    {user.bio && <p className="friend-bio">{user.bio}</p>}
    {item.message && <p className="friend-message">{item.message}</p>}
    <div className="friend-card-actions">
      {relation.status === 'NONE' && <Button variant="dark" disabled={busy || uncertain} aria-label={`Gửi lời mời tới ${user.full_name}`} onClick={() => onAction('send')}>Kết bạn</Button>}
      {relation.status === 'REQUEST_SENT' && <Button variant="secondary" disabled={busy || uncertain} aria-label={`Hủy lời mời tới ${user.full_name}`} onClick={() => onAction('cancel')}>Hủy lời mời</Button>}
      {relation.status === 'REQUEST_RECEIVED' && <><Button variant="dark" disabled={busy || uncertain} aria-label={`Chấp nhận lời mời của ${user.full_name}`} onClick={() => onAction('accept')}>Chấp nhận</Button><Button variant="secondary" disabled={busy || uncertain} aria-label={`Từ chối lời mời của ${user.full_name}`} onClick={() => onAction('reject')}>Từ chối</Button></>}
      {relation.status === 'FRIENDS' && <Button variant="secondary" disabled={busy || uncertain} aria-label={`Hủy kết bạn với ${user.full_name}`} onClick={onUnfriend}>Hủy kết bạn</Button>}
    </div>
    {error && <div className="friend-error" role="alert"><p>{error.message}</p>{!uncertain && <Button variant="secondary" disabled={busy} onClick={onCheck}>Kiểm tra trạng thái</Button>}</div>}
  </article></li>
}

function FriendsWorkspace({ user, request, tab }) {
  const memory = useMemo(() => friendsMemory.forUser(user.user_id), [user.user_id])
  const [initialTab] = useState(tab)
  const store = useMemo(() => createFriendsStore(createFriendsService({ request }, user.user_id), memory, initialTab), [request, user.user_id, memory, initialTab])
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot), unresolved = useSyncExternalStore(memory.subscribe, memory.getSnapshot)
  const [confirming, setConfirming] = useState(null), opener = useRef(null), title = useRef(null), notice = useRef(null), wasConfirming = useRef(false)
  useEffect(() => { void store.start(); return () => store.dispose() }, [store])
  useEffect(() => { void store.selectTab(tab) }, [store, tab])
  useEffect(() => { if (state.notice) notice.current?.focus() }, [state.notice])
  useEffect(() => {
    if (!confirming && wasConfirming.current) (opener.current?.isConnected ? opener.current : title.current)?.focus()
    wasConfirming.current = Boolean(confirming)
  }, [confirming])
  const view = state.views[state.tab], busy = Boolean(state.busy), searching = state.tab === 'search'
  const perform = (action, item) => { void store.act(action, item.user, state.relations[item.user.user_id] || item.relationship).catch(() => {}) }
  return <section className="friends-page">
    <div className="friends-intro"><div><p className="eyebrow">THÊM MỘT NGƯỜI BẠN, THÊM MỘT CÂU CHUYỆN</p><h1 ref={title} tabIndex={-1}>Bạn bè</h1><p className="page-description">Giữ những kết nối thân quen, mở lòng với những người bạn mới.</p></div><Button variant="secondary" disabled={busy || view.status === 'loading' || (searching && !view.query)} onClick={store.refresh}><Icon name="refresh" size={17} />Làm mới</Button></div>
    <nav className="friend-tabs" aria-label="Mục bạn bè">{Object.entries(FRIEND_TABS).map(([key, label]) => <Link key={key} to={`/friends?tab=${key}`} aria-current={state.tab === key ? 'page' : undefined}>{label}{state.views[key].meta && !state.views[key].query && <span>{state.views[key].meta.total_items}</span>}</Link>)}</nav>
    <Filters key={state.tab} tab={state.tab} view={view} busy={busy} store={store} />
    {state.notice && <p ref={notice} className="friend-notice" role="status" tabIndex={-1}><Icon name="check" size={17} />{state.notice}</p>}
    {Object.values(unresolved).map(entry => <div className="friend-error friend-unresolved" key={entry.user.user_id} role="alert"><p>Thao tác với <strong>{entry.user.full_name}</strong> chưa được xác nhận. Kiểm tra trạng thái trước khi gửi tiếp.</p><Button variant="secondary" disabled={busy} onClick={() => { void store.check(entry.user).catch(() => {}) }}>Kiểm tra trạng thái của {entry.user.full_name}</Button>{state.errors[entry.user.user_id] && <p>{state.errors[entry.user.user_id].message}</p>}</div>)}
    {view.status === 'loading' && <div className="friend-empty" role="status"><span className="auth-spinner" aria-hidden="true" /><p>Đang tải danh sách…</p></div>}
    {view.error && <div className="friend-error" role="alert"><p>{view.error.message}</p><Button variant="secondary" disabled={busy} onClick={store.refresh}>Thử tải lại</Button></div>}
    {view.status === 'ready' && !view.items.length && <div className="friend-empty"><Icon name={searching ? 'search' : 'people'} size={34} /><h2>{searching && !view.query ? 'Một lời chào bắt đầu từ đây.' : searching ? 'Chưa tìm thấy người phù hợp với từ khóa.' : state.tab === 'friends' ? view.query ? 'Chưa tìm thấy bạn bè với tên này.' : 'Những kết nối mới đang chờ bạn.' : state.tab === 'received' ? 'Bạn chưa có lời mời mới.' : 'Bạn chưa gửi lời mời nào.'}</h2><p>{searching ? 'Tìm bằng tên hoặc tên tài khoản.' : state.tab === 'friends' ? view.query ? 'Thử tên khác hoặc để trống từ khóa để xem tất cả bạn bè.' : 'Ghé mục Tìm người để bắt đầu một kết nối.' : 'Danh sách sẽ cập nhật khi có thay đổi. Bạn cũng có thể bấm Làm mới.'}</p></div>}
    <ul className="friend-grid" aria-label={FRIEND_TABS[state.tab]} aria-busy={view.status === 'loading'}>{view.items.map(item => {
      const id = item.user.user_id, relation = state.relations[id] || item.relationship
      return <FriendCard key={id} item={item} relation={relation} busy={busy} uncertain={Boolean(unresolved[id])} error={state.errors[id]} onAction={action => perform(action, item)} onCheck={() => { void store.check(item.user).catch(() => {}) }} onUnfriend={event => { opener.current = event.currentTarget; setConfirming({ ...item, relationship: relation }) }} />
    })}</ul>
    {view.moreError && <div className="friend-error" role="alert"><p>{view.moreError.message}</p><Button variant="secondary" disabled={busy} onClick={store.loadMore}>Thử tải thêm</Button></div>}
    {view.meta?.has_next && !view.moreError && <div className="friend-pagination"><Button variant="secondary" disabled={busy || view.loadingMore || view.status === 'loading'} onClick={store.loadMore}>{view.loadingMore ? 'Đang tải…' : 'Xem thêm'}</Button></div>}
    {confirming && <UnfriendDialog target={confirming} relationship={state.relations[confirming.user.user_id] || confirming.relationship} busy={busy} uncertain={Boolean(unresolved[confirming.user.user_id])} error={state.errors[confirming.user.user_id]} onCancel={() => setConfirming(null)} onConfirm={() => { void store.act('unfriend', confirming.user, confirming.relationship).then(() => setConfirming(null)).catch(() => {}) }} onCheck={() => { void store.check(confirming.user).then(() => setConfirming(null)).catch(() => {}) }} />}
  </section>
}

export default function FriendsPage() {
  const { user, request } = useAuth(), [params] = useSearchParams()
  const tab = Object.hasOwn(FRIEND_TABS, params.get('tab')) ? params.get('tab') : 'friends'
  if (!user?.user_id) return <section><h1>Bạn bè</h1><p>Tài khoản này chưa có hồ sơ người dùng để sử dụng tính năng Bạn bè.</p></section>
  return <FriendsWorkspace key={user.user_id} user={user} request={request} tab={tab} />
}
