import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.js'
import Button from '../../components/ui/Button.jsx'
import Avatar from '../../components/ui/Avatar.jsx'
import UserProfileLink from '../../components/ui/UserProfileLink.jsx'
import { searchPath, validSearchQuery } from '../../services/searchPath.js'
import { createSearchPostsService, createSearchService } from './searchService.js'
import { createSearchPeopleStore } from './searchPeopleStore.js'
import PeopleSearchInput from './PeopleSearchInput.jsx'
import PostCollection from '../feed/PostCollection.jsx'
import './search.css'

function People({ request, user, query }) {
  const store = useMemo(() => createSearchPeopleStore(createSearchService({ request }, user.user_id), query), [request, user.user_id, query])
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  useEffect(() => { void store.start(); return () => store.dispose() }, [store])
  return <section aria-label="Kết quả người dùng">
    <div className="search-results-heading"><h2>Mọi người</h2><Button variant="secondary" disabled={state.status === 'loading' || state.loadingMore} onClick={store.refresh}>Làm mới kết quả</Button></div>
    {state.status === 'loading' && <p role="status">Đang tìm người…</p>}
    {state.error && <div role="alert" className="feed-error"><p>Chưa tìm được kết quả.</p><Button onClick={store.refresh}>Thử tải lại</Button></div>}
    {state.status === 'ready' && !state.items.length && <p className="search-empty">Không tìm thấy người phù hợp với từ khóa này.</p>}
    <ul className="search-people">{state.items.map(person => <li key={person.user_id}>
      <UserProfileLink userId={person.user_id} viewerId={user.user_id} className="user-profile-avatar-link" aria-label={`Xem hồ sơ ${person.full_name}`}><Avatar url={person.avatar_url} name={person.full_name} /></UserProfileLink>
      <div><h3><UserProfileLink userId={person.user_id} viewerId={user.user_id}>{person.full_name}</UserProfileLink></h3>{person.username && <p>@{person.username}</p>}</div>
    </li>)}</ul>
    {state.moreError && <p role="alert">Chưa tải thêm được kết quả. Hãy thử lại.</p>}
    {state.hasNext && <Button variant="secondary" disabled={state.loadingMore} onClick={store.more}>{state.loadingMore ? 'Đang tải…' : state.moreError ? 'Thử tải thêm' : 'Xem thêm người dùng'}</Button>}
  </section>
}

function Posts({ request, user, query }) {
  const service = useMemo(() => createSearchPostsService({ request }, user.user_id, query), [request, user.user_id, query])
  return <PostCollection service={service} user={user} emptyMessage="Không tìm thấy bài viết phù hợp với từ khóa này." />
}

function SearchWorkspace({ query, type, setParams, user, request }) {
  const [draft, setDraft] = useState(query), [error, setError] = useState(null), [revision, setRevision] = useState(0)
  const input = useRef(null), valid = validSearchQuery(query)
  function submit(event) {
    event.preventDefault()
    if (!validSearchQuery(draft)) { setError('Nhập từ khóa từ 1 đến 200 ký tự.'); input.current?.focus(); return }
    setError(null)
    if (draft.trim() === query) setRevision(value => value + 1)
    setParams({ q: draft.trim(), type })
  }
  return <section className="search-page"><p className="eyebrow">TÌM NHỮNG ĐIỀU BẠN QUAN TÂM</p><h1>Tìm kiếm</h1>
    <form className={type === 'users' ? 'search-form search-form--people' : 'search-form'} onSubmit={submit} noValidate><div><label htmlFor="search-query">Tên, tài khoản hoặc nội dung bài viết</label>
      <PeopleSearchInput ref={input} id="search-query" value={draft} onValueChange={setDraft} enabled={type === 'users'}
        aria-invalid={Boolean(error)} aria-describedby={error ? 'search-error' : undefined} placeholder="Bạn muốn tìm gì?" />
      {error && <p id="search-error" role="alert">{error}</p>}</div><Button type="submit">Tìm kiếm</Button></form>
    <nav className="search-tabs" aria-label="Loại kết quả"><Link to={searchPath(query, 'users')} aria-current={type === 'users' ? 'page' : undefined}>Mọi người</Link><Link to={searchPath(query, 'posts')} aria-current={type === 'posts' ? 'page' : undefined}>Bài viết</Link></nav>
    {!query ? <p className="search-empty">Nhập từ khóa để bắt đầu tìm kiếm.</p> : !valid ? <p role="alert">Từ khóa trên đường dẫn phải từ 1 đến 200 ký tự.</p> : <>
      <p className="search-summary">Kết quả cho “{query}”</p>
      {type === 'posts' ? <Posts key={revision} request={request} user={user} query={query} /> : <People key={revision} request={request} user={user} query={query} />}
    </>}
  </section>
}
export default function SearchPage() {
  const [params, setParams] = useSearchParams(), { user, request } = useAuth()
  const query = (params.get('q') || '').trim(), type = params.get('type') === 'posts' ? 'posts' : 'users'
  return user?.user_id ? <SearchWorkspace key={JSON.stringify([user.user_id, query, type])} query={query} type={type} setParams={setParams} user={user} request={request} /> : <p>Hồ sơ hiện chưa khả dụng.</p>
}
