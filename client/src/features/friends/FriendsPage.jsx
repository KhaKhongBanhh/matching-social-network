import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.js'
import Avatar from '../../components/ui/Avatar.jsx'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import UserProfileLink from '../../components/ui/UserProfileLink.jsx'
import { friendsMemory } from './friendsRuntime.js'
import { createFriendsService, FRIEND_TABS } from './friendsService.js'
import { createFriendsStore } from './friendsStore.js'
import { BlockDialog, RelationshipActions, RelationshipLabel, UnfriendDialog } from './RelationshipControls.jsx'
import StartDirectMessageButton from '../messages/StartDirectMessageButton.jsx'
import PeopleSearchInput from '../search/PeopleSearchInput.jsx'

const compactQuery = '(max-width: 680px)'
function subscribeCompact(listener) {
  const media = window.matchMedia(compactQuery)
  media.addEventListener('change', listener)
  return () => media.removeEventListener('change', listener)
}
const isCompact = () => window.matchMedia(compactQuery).matches

function FriendSheet({ title, onClose, children }) {
  const dialog = useRef(null), id = useId()
  useEffect(() => {
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [])
  return <dialog ref={dialog} className="friend-sheet" aria-labelledby={id} onCancel={onClose}>
    <header><h2 id={id}>{title}</h2>
      <button type="button" className="friend-mini" aria-label="Đóng" onClick={onClose}><Icon name="close" /></button>
    </header>
    {children}
  </dialog>
}

function Filters({ tab, view, busy, store, compact }) {
  const [draft, setDraft] = useState(null)
  const id = useId(), [query, setQuery] = useState(view.query), [sort, setSort] = useState(view.sort), [error, setError] = useState(null)
  if (!['friends', 'search'].includes(tab)) return null
  async function submit(event) {
    event.preventDefault(); setError(null)
    const chosen = compact ? draft ?? sort : sort
    setSort(chosen)
    setDraft(null)
    try { await store.filter(query, chosen) } catch (problem) { setError(problem.message) }
  }
  const queryId = id + '-query', searching = tab === 'search'
  return <form className={searching ? 'friend-filters friend-filters--people' : 'friend-filters'} onSubmit={submit} aria-label={searching ? 'Tìm người' : 'Lọc bạn bè'}>
    <div className="friend-query"><label htmlFor={queryId}>{searching ? 'Tên hoặc tên tài khoản' : 'Tìm trong bạn bè'}</label>
      {searching ? <PeopleSearchInput id={queryId} value={query} onValueChange={setQuery} disabled={busy}
        leading={<Icon name="search" size={18} />} placeholder="Bạn muốn tìm ai?" />
        : <div className="friend-input-field"><Icon name="search" size={18} /><input id={queryId} value={query}
          onChange={event => setQuery(event.target.value)} disabled={busy} type={compact ? 'search' : 'text'} enterKeyHint="search" placeholder={compact ? 'Tìm trong bạn bè' : 'Nhập tên bạn bè…'} /></div>}</div>
    {compact && !searching ? <>
      {(query || view.query) && <button type="submit" className="friend-mini" aria-label="Áp dụng tìm kiếm" disabled={busy}><Icon name="search" /></button>}
      <button type="button" className="friend-mini friend-filter-trigger" aria-label="Sắp xếp bạn bè" aria-haspopup="dialog" disabled={busy} onClick={() => setDraft(sort)}><Icon name="settings" /></button>
      {draft !== null && <FriendSheet title="Sắp xếp bạn bè" onClose={() => setDraft(null)}>
        {['recent', 'name'].map(value => <label key={value}><input type="radio" name="friend-sort" checked={draft === value} onChange={() => setDraft(value)} />{value === 'recent' ? 'Kết bạn gần đây' : 'Theo tên'}</label>)}
        <Button type="submit" variant="dark" disabled={busy}>Áp dụng</Button>
      </FriendSheet>}
    </> : <>
    {tab === 'friends' && <div className="friend-sort"><label htmlFor={`${id}-sort`}>Sắp xếp</label><select id={`${id}-sort`} value={sort} disabled={busy} onChange={event => setSort(event.target.value)}><option value="recent">Kết bạn gần đây</option><option value="name">Theo tên</option></select></div>}
    <Button type="submit" variant="dark" disabled={busy}>{tab === 'search' ? 'Tìm người' : 'Áp dụng'}</Button>
    </>}
    {error && <p className="friend-filter-error" role="alert">{error}</p>}
  </form>
}

function FriendCard({ compact, item, viewerId, relation, blocked, suggestion, hiding, busy, error, uncertain, onAction, onUnfriend, onUnblock, onCheck, onDismiss }) {
  const { user } = item
  const [options, setOptions] = useState(false)
  const trigger = useRef(null)
  const simple = compact && relation.status === 'FRIENDS' && !blocked && !suggestion
  const avatar = <Avatar url={user.avatar_url} name={user.full_name} />
  return <li><article className={simple ? "friend-card friend-compact" : "friend-card"} aria-label={user.full_name}>
    <div className="friend-person">
      {blocked ? avatar : <UserProfileLink userId={user.user_id} viewerId={viewerId} className="user-profile-avatar-link" aria-label={`Xem hồ sơ ${user.full_name}`}>{avatar}</UserProfileLink>}
      <div><h2>{blocked ? user.full_name : <UserProfileLink userId={user.user_id} viewerId={viewerId}>{user.full_name}</UserProfileLink>}</h2>
        {user.username && <p className="friend-username">@{user.username}</p>}
        {(!suggestion || relation.status !== 'NONE') && <p className="friend-relationship"><RelationshipLabel status={relation.status} /></p>}
      </div>
    </div>
    {suggestion && <p className="friend-suggestion-reason"><Icon name="people" size={16} /><span>{item.mutualFriendCount > 0 ? `Có ${item.mutualFriendCount} bạn chung` : 'Khám phá thêm một người bạn mới'}</span></p>}
    {user.bio && <p className="friend-bio">{user.bio}</p>}
    {item.message && <p className="friend-message">{item.message}</p>}
    <div className="friend-card-actions">
      {simple ? <>
        <StartDirectMessageButton targetId={user.user_id} name={user.full_name} relationship={relation.status} disabled={busy || uncertain} />
        <button type="button" className="friend-mini" ref={trigger} aria-haspopup="dialog" aria-label={`Tùy chọn cho ${user.full_name}`} onClick={() => setOptions(true)}><Icon name="more" /></button>
        {options && <FriendSheet title={user.full_name} onClose={() => setOptions(false)}>
          <UserProfileLink userId={user.user_id} viewerId={viewerId}>Xem trang cá nhân</UserProfileLink>
          <RelationshipActions user={user} relation={relation} busy={busy} uncertain={uncertain} onAction={onAction}
            onUnfriend={() => { setOptions(false); onUnfriend(trigger.current) }} />
        </FriendSheet>}
      </> : blocked
        ? relation.status === 'BLOCKED' && <Button variant="secondary" disabled={busy || uncertain} onClick={onUnblock} aria-label={`Bỏ chặn ${user.full_name}`}>Bỏ chặn</Button>
        : <><RelationshipActions user={user} relation={relation} busy={busy} uncertain={uncertain} onAction={onAction} onUnfriend={event => onUnfriend(event.currentTarget)} />
          {suggestion ? <Button variant="secondary" disabled={busy || uncertain} onClick={onDismiss} aria-label={`Ẩn gợi ý về ${user.full_name}`}>{hiding ? 'Đang ẩn…' : 'Ẩn gợi ý'}</Button>
            : <StartDirectMessageButton targetId={user.user_id} name={user.full_name} relationship={relation.status} disabled={busy || uncertain} />}</>}
    </div>
    {error && <div className="friend-error" role="alert"><p>{error.message}</p>{!uncertain && <Button variant="secondary" disabled={busy} onClick={onCheck}>Kiểm tra trạng thái</Button>}</div>}
  </article></li>
}

const tabIcons = {
  friends: 'people', suggestions: 'spark', received: 'check',
  sent: 'send', search: 'search', blocked: 'shield',
}

function MobileTabs({ state }) {
  const [open, setOpen] = useState(false)
  const more = ['sent', 'search', 'blocked']
  return <nav className="friend-tabs" aria-label="Mục bạn bè">
    {['friends', 'received', 'suggestions'].map(key =>
      <Link key={key} to={`/friends?tab=${key}`} aria-current={state.tab === key ? 'page' : undefined}>
        {key === 'received' ? 'Lời mời' : FRIEND_TABS[key]}
      </Link>)}
    <button type="button" aria-haspopup="dialog" className={more.includes(state.tab) ? 'selected' : ''} onClick={() => setOpen(true)}>Thêm <Icon name="chevron" size={16} /></button>
    {open && <FriendSheet title="Mục khác" onClose={() => setOpen(false)}>
      {more.map(key => <Link key={key} to={`/friends?tab=${key}`} aria-current={state.tab === key ? 'page' : undefined} onClick={() => setOpen(false)}>
        <Icon name={tabIcons[key]} size={18} />{FRIEND_TABS[key]}
      </Link>)}
    </FriendSheet>}
  </nav>
}

function FriendsWorkspace({ user, request, tab }) {
  const compact = useSyncExternalStore(subscribeCompact, isCompact, () => false)
  const location = useLocation()
  const [arrivalNotice] = useState(() => location.state?.friendNotice || null)
  const memory = useMemo(() => friendsMemory.forUser(user.user_id), [user.user_id])
  const [initialTab] = useState(tab)
  const store = useMemo(() => createFriendsStore(createFriendsService({ request }, user.user_id), memory, initialTab), [request, user.user_id, memory, initialTab])
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot), unresolved = useSyncExternalStore(memory.subscribe, memory.getSnapshot)
  const [confirming, setConfirming] = useState(null), opener = useRef(null), title = useRef(null), suggestionTitle = useRef(null), notice = useRef(null), wasConfirming = useRef(false)
  useEffect(() => { void store.start(); return () => store.dispose() }, [store])
  useEffect(() => { void store.selectTab(tab) }, [store, tab])
  useEffect(() => { if (state.notice) notice.current?.focus() }, [state.notice])
  useEffect(() => { if (state.dismissNotice) suggestionTitle.current?.focus() }, [state.dismissNotice])
  useEffect(() => {
    if (!confirming && wasConfirming.current) (opener.current?.isConnected ? opener.current : title.current)?.focus()
    wasConfirming.current = Boolean(confirming)
  }, [confirming])
  const view = state.views[state.tab], busy = Boolean(state.busy || state.dismissBusy), searching = state.tab === 'search', suggesting = state.tab === 'suggestions'
  const ConfirmDialog = confirming?.action === 'unblock' ? BlockDialog : UnfriendDialog
  const perform = (action, item) => { void store.act(action, item.user, state.relations[item.user.user_id] || item.relationship).catch(() => {}) }
  return <section className="friends-page">
    <div className="friends-intro"><div><p className="eyebrow">THÊM MỘT NGƯỜI BẠN, THÊM MỘT CÂU CHUYỆN</p><h1 ref={title} tabIndex={-1}>{compact ? FRIEND_TABS[state.tab] : 'Bạn bè'}{compact && view.meta && !view.query && <span>{view.meta.total_items}</span>}</h1><p className="page-description">Giữ những kết nối thân quen, mở lòng với những người bạn mới.</p></div><Button variant="secondary" disabled={busy || view.status === 'loading' || (searching && !view.query)} onClick={store.refresh}><Icon name="refresh" size={17} />Làm mới</Button></div>
    {compact ? <MobileTabs state={state} /> : <nav className="friend-tabs" aria-label="Mục bạn bè">{Object.entries(FRIEND_TABS).map(([key, label]) => <Link key={key} to={`/friends?tab=${key}`} aria-current={state.tab === key ? 'page' : undefined}><Icon name={tabIcons[key]} size={18} />{label}{state.views[key].meta && !state.views[key].query && <span>{state.views[key].meta.total_items}</span>}</Link>)}</nav>}
    <Filters compact={compact} key={state.tab} tab={state.tab} view={view} busy={busy} store={store} />
    {suggesting && <div className="friend-suggestions-intro"><h2 ref={suggestionTitle} tabIndex={-1}>Những người bạn có thể biết</h2><p>Ưu tiên người có bạn chung, sau đó là những hồ sơ công khai để bạn khám phá. Ẩn gợi ý bạn không muốn xem lại.</p></div>}
    {state.dismissNotice && <p className="friend-notice" role="status">{state.dismissNotice}</p>}
    {state.dismissError && <div className="friend-error" role="alert"><p>Chưa xác nhận đã ẩn gợi ý về {state.dismissError.user.full_name}. {state.dismissError.message}</p><Button variant="secondary" disabled={busy} onClick={() => { void store.dismiss(state.dismissError.user) }}>Thử ẩn lại</Button></div>}
    {(state.notice || arrivalNotice) && <p ref={notice} className="friend-notice" role="status" tabIndex={-1}><Icon name="check" size={17} />{state.notice || arrivalNotice}</p>}
    {Object.values(unresolved).map(entry => <div className="friend-error friend-unresolved" key={entry.user.user_id} role="alert"><p>Thao tác với <strong>{entry.user.full_name}</strong> chưa được xác nhận. Kiểm tra trạng thái trước khi gửi tiếp.</p><Button variant="secondary" disabled={busy} onClick={() => { void store.check(entry.user).catch(() => {}) }}>Kiểm tra trạng thái của {entry.user.full_name}</Button>{state.errors[entry.user.user_id] && <p>{state.errors[entry.user.user_id].message}</p>}</div>)}
    {view.status === 'loading' && <div className="friend-empty" role="status"><span className="auth-spinner" aria-hidden="true" /><p>Đang tải danh sách…</p></div>}
    {view.error && <div className="friend-error" role="alert"><p>{view.error.message}</p><Button variant="secondary" disabled={busy} onClick={store.refresh}>Thử tải lại</Button></div>}
    {view.status === 'ready' && !view.items.length && <div className="friend-empty"><Icon name={searching ? 'search' : 'people'} size={34} /><h2>{suggesting ? 'Chưa có gợi ý mới.' : state.tab === 'blocked' ? 'Bạn chưa chặn ai.' : searching && !view.query ? 'Một lời chào bắt đầu từ đây.' : searching ? 'Chưa tìm thấy người phù hợp với từ khóa.' : state.tab === 'friends' ? view.query ? 'Chưa tìm thấy bạn bè với tên này.' : 'Những kết nối mới đang chờ bạn.' : state.tab === 'received' ? 'Bạn chưa có lời mời mới.' : 'Bạn chưa gửi lời mời nào.'}</h2><p>{suggesting ? 'Bạn có thể tìm người theo tên hoặc quay lại khi cộng đồng có thêm kết nối.' : searching ? 'Tìm bằng tên hoặc tên tài khoản.' : state.tab === 'friends' ? view.query ? 'Thử tên khác hoặc để trống từ khóa để xem tất cả bạn bè.' : 'Ghé mục Tìm người để bắt đầu một kết nối.' : 'Danh sách sẽ cập nhật khi có thay đổi. Bạn cũng có thể bấm Làm mới.'}</p>{suggesting && <Link className="friend-find-link" to="/friends?tab=search">Tìm người</Link>}</div>}
    <ul className="friend-grid" aria-label={FRIEND_TABS[state.tab]} aria-busy={view.status === 'loading'}>{view.items.map(item => {
      const id = item.user.user_id, relation = state.relations[id] || item.relationship
      return <FriendCard compact={compact && state.tab === 'friends'} key={id} item={item} viewerId={user.user_id} relation={relation} blocked={state.tab === 'blocked'} suggestion={suggesting} hiding={state.dismissBusy === id} busy={busy} uncertain={Object.hasOwn(unresolved, id)} error={state.errors[id]} onAction={action => perform(action, item)} onCheck={() => { void store.check(item.user).catch(() => {}) }} onDismiss={() => { void store.dismiss(item.user) }}
        onUnfriend={button => { opener.current = button; setConfirming({ ...item, action: 'unfriend', relationship: relation }) }}
        onUnblock={event => { opener.current = event.currentTarget; setConfirming({ ...item, action: 'unblock', relationship: relation }) }} />
    })}</ul>
    {view.moreError && <div className="friend-error" role="alert"><p>{view.moreError.message}</p><Button variant="secondary" disabled={busy} onClick={store.loadMore}>Thử tải thêm</Button></div>}
    {view.meta?.has_next && !view.moreError && <div className="friend-pagination"><Button variant="secondary" disabled={busy || view.loadingMore || view.status === 'loading'} onClick={store.loadMore}>{view.loadingMore ? 'Đang tải…' : 'Xem thêm'}</Button></div>}
    {confirming && <ConfirmDialog action={confirming.action} target={confirming} relationship={state.relations[confirming.user.user_id] || confirming.relationship}
        busy={busy} uncertain={Boolean(unresolved[confirming.user.user_id])} error={state.errors[confirming.user.user_id]}
        onCancel={() => setConfirming(null)}
        onConfirm={() => { void store.act(confirming.action, confirming.user, confirming.relationship).then(() => setConfirming(null)).catch(() => {}) }}
        onCheck={() => { void store.check(confirming.user).then(() => setConfirming(null)).catch(() => {}) }} />}
  </section>
}

export default function FriendsPage() {
  const { user, request } = useAuth(), [params] = useSearchParams()
  const tab = Object.hasOwn(FRIEND_TABS, params.get('tab')) ? params.get('tab') : 'friends'
  if (!user?.user_id) return <section><h1>Bạn bè</h1><p>Tài khoản này chưa có hồ sơ người dùng để sử dụng tính năng Bạn bè.</p></section>
  return <FriendsWorkspace key={user.user_id} user={user} request={request} tab={tab} />
}
