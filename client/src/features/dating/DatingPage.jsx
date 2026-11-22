import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Avatar from '../../components/ui/Avatar.jsx'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { useAuth } from '../auth/useAuth.js'
import { MessageRealtimeContext } from '../messages/messageRealtimeContext.js'
import DatingMedia from './DatingMedia.jsx'
import DatingProfileEditor from './DatingProfileEditor.jsx'
import DatingProfileCard from './DatingProfileCard.jsx'
import { dating, quotaFromError, uncertainWrite } from './datingService.js'
import './dating.css'

const tabs = [
  ['discover', 'Khám phá'],
  ['likes', 'Đã thích bạn'],
  ['matches', 'Tương hợp'],
]
const tabIcons = { discover: 'compass', likes: 'heart', matches: 'message' }
const headings = {
  discover: ['Gợi ý dành cho bạn', 'Một lời chào có thể là khởi đầu của điều đặc biệt.'],
  likes: ['Đã thích bạn', 'Những người muốn tìm hiểu bạn. Hãy khám phá xem nhé.'],
  matches: ['Tương hợp', 'Bạn đã có điểm chung đầu tiên. Bắt đầu trò chuyện thôi.'],
  profile: ['Hồ sơ của bạn', 'Thể hiện con người bạn, theo cách của riêng bạn.'],
  filters: ['Bạn muốn gặp ai?', 'Điều chỉnh một chút để tìm những kết nối phù hợp hơn.'],
}
const loaders = { discover: (_page, signal) => dating.suggestions(signal), likes: dating.likes, matches: dating.matches }

function useDatingData(load, page) {
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState(null)
  const reload = useCallback(() => setRevision(value => value + 1), [])
  useEffect(() => {
    const controller = new AbortController()
    load(page, controller.signal).then(value => {
      if (!controller.signal.aborted) setResult({ page, revision, value })
    }, error => {
      if (!controller.signal.aborted) setResult({ page, revision, error })
    })
    return () => controller.abort()
  }, [load, page, revision])
  return {
    result: result?.page === page && result.revision === revision ? result : null,
    reload,
  }
}

function EmptyState({ title, children }) {
  return <section className="dating-empty">
    <span className="dating-symbol"><Icon name="heart" /></span>
    <h2>{title}</h2>{children}
  </section>
}

function IncomingProfileDialog({ profile, disabled, onClose, onSwipe, children }) {
  const dialog = useRef(null)
  useEffect(() => {
    const element = dialog.current
    const previous = document.activeElement
    const previousOverflow = document.body.style.overflow
    element.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      element.close()
      document.body.style.overflow = previousOverflow
      if (previous?.isConnected) previous.focus({ preventScroll: true })
    }
  }, [])
  return <dialog ref={dialog} className="dating-dialog dating-incoming-dialog" aria-label={'Hồ sơ của ' + profile.user.full_name}
    onCancel={event => { event.preventDefault(); if (!disabled) onClose() }}>
    <div className="dating-incoming-heading"><strong>Đã thích bạn</strong>
      <button className="dating-icon-button" type="button" aria-label="Đóng hồ sơ" disabled={disabled} onClick={onClose}><Icon name="close" /></button>
    </div>
    {children}
    <DatingProfileCard profile={profile} incoming disabled={disabled} onSwipe={onSwipe} />
  </dialog>
}

function useOpenChat() {
  const navigate = useNavigate()
  const mounted = useRef(false)
  const inFlight = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  async function open(id) {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setError(null)
    try {
      const path = await dating.openChat(id)
      if (mounted.current) navigate(path)
    } catch (failure) {
      if (mounted.current) setError(failure.message)
    } finally {
      inFlight.current = false
      if (mounted.current) setBusy(false)
    }
  }
  return { open, busy, error }
}

function MatchCard({ match, onUnmatch }) {
  const { open, busy, error } = useOpenChat()
  const peer = match.matched_user
  return <li className="dating-match-card">
    <Avatar name={peer.full_name} url={peer.avatar_url} />
    <div className="dating-match-copy"><strong>{peer.full_name}</strong>
      <p>{match.last_message?.type === 'TEXT' || match.last_message?.type === 'SYSTEM' ? match.last_message.content :
        match.last_message ? 'Đã chia sẻ một tệp đính kèm' : 'Một kết nối mới. Gửi lời chào nhé!'}</p>
    </div>
    <div className="dating-match-actions">
      <Button onClick={() => open(match.match_id)} disabled={busy}><Icon name="message" />{busy ? 'Đang mở…' : 'Nhắn tin'}</Button>
      <details className="dating-match-menu">
        <summary aria-label={'Tùy chọn tương hợp với ' + peer.full_name}>⋯</summary>
        <button type="button" disabled={busy} onClick={event => {
          event.currentTarget.closest('details').open = false
          onUnmatch(match)
        }}>Hủy tương hợp</button>
      </details>
    </div>
    {error && <p className="dating-error" role="alert">{error}</p>}
  </li>
}

function UnmatchDialog({ match, onClose, onDone }) {
  const dialog = useRef(null)
  const inFlight = useRef(false)
  const mounted = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  useEffect(() => {
    mounted.current = true
    const element = dialog.current
    element.showModal()
    return () => { mounted.current = false; element.close() }
  }, [])
  async function confirm() {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setError(null)
    try {
      await dating.unmatch(match.match_id)
      if (mounted.current) onDone()
    } catch (failure) {
      if (mounted.current) setError(uncertainWrite(failure) && failure.code !== 'RETRY_REQUIRED'
        ? 'Chưa xác nhận được kết quả. Bấm Hủy tương hợp để thử lại.'
        : failure.message)
    } finally {
      inFlight.current = false
      if (mounted.current) setBusy(false)
    }
  }
  return <dialog ref={dialog} className="dating-dialog" aria-labelledby="dating-unmatch-title" aria-describedby="dating-unmatch-impact"
    onCancel={event => { event.preventDefault(); if (!inFlight.current) onClose() }}>
    <h2 id="dating-unmatch-title">Hủy tương hợp?</h2>
    <p className="dating-muted">Bạn và {match.matched_user.full_name} sẽ biến mất khỏi danh sách Tương hợp của nhau.</p>
    <p id="dating-unmatch-impact" className="dating-muted">{match.dating_conversation
      ? 'Hai bạn vẫn xem được tin nhắn cũ nhưng không thể gửi tin mới trong hội thoại Hẹn hò.'
      : match.conversation_id ? 'Hội thoại hai bạn đã có từ trước vẫn hoạt động trong Tin nhắn.'
      : 'Hai bạn sẽ không thể mở hội thoại từ tương hợp này.'}</p>
    <div className="dating-card-actions">
      <Button variant="secondary" autoFocus onClick={onClose} disabled={busy}>Quay lại</Button>
      <Button onClick={confirm} disabled={busy}>{busy ? 'Đang hủy…' : 'Hủy tương hợp'}</Button>
    </div>
    {error && <p className="dating-error" role="alert">{error}</p>}
  </dialog>
}

function MatchDialog({ match, viewer, onClose }) {
  const dialog = useRef(null)
  const { open, busy, error } = useOpenChat()
  useEffect(() => {
    const element = dialog.current
    const previous = document.activeElement
    element.showModal()
    return () => {
      element.close()
      if (previous?.isConnected) previous.focus()
    }
  }, [])
  return <dialog ref={dialog} className="dating-dialog dating-match-dialog" aria-labelledby="dating-match-title" onCancel={event => { event.preventDefault(); onClose() }}>
    <span className="dating-match-kicker">MỘT KẾT NỐI MỚI</span>
    <div className="dating-duo">
      <Avatar name={viewer.full_name} url={viewer.avatar_url} /><span className="dating-symbol"><Icon name="heart" /></span>
      <Avatar name={match.matched_user.full_name} url={match.matched_user.avatar_url} />
    </div>
    <h2 id="dating-match-title">Hai bạn đã tương hợp!</h2>
    <p className="dating-muted">Bạn và {match.matched_user.full_name} đã thích nhau.</p>
    <div className="dating-card-actions">
      <Button variant="secondary" onClick={onClose}>Đóng</Button>
      <Button onClick={() => open(match.match_id)} disabled={busy}><Icon name="message" />{busy ? 'Đang mở…' : 'Nhắn tin'}</Button>
    </div>
    {error && <p className="dating-error" role="alert">{error}</p>}
  </dialog>
}

function DatingBrowse({ view, onMatch, onProfile, distanceRadius }) {
  const [page, setPage] = useState(1)
  const [dismissed, setDismissed] = useState(() => new Set())
  const [pending, setPending] = useState(null)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [swipeQuota, setSwipeQuota] = useState(null)
  const [unmatch, setUnmatch] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const lock = useRef(false)
  const mounted = useRef(false)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const { result, reload } = useDatingData(loaders[view], page)
  const realtime = useContext(MessageRealtimeContext)
  useEffect(() => realtime?.listen(event => {
    if (event.kind === 'dating' || event.kind === 'resume') reload()
  }), [realtime, reload])
  const visible = (result?.value?.items ?? []).filter(item => !dismissed.has(item.user?.user_id))
  const discovery = view === 'discover'
  const matches = view === 'matches'
  const selected = !discovery && !matches ? visible.find(item => item.user.user_id === selectedId) : null
  const loadedQuota = result?.value?.superLikeQuota
  const useSwipeQuota = swipeQuota && loadedQuota && (swipeQuota.resets_at > loadedQuota.resets_at ||
    (swipeQuota.resets_at === loadedQuota.resets_at && swipeQuota.remaining < loadedQuota.remaining))
  const quota = useSwipeQuota ? swipeQuota : loadedQuota
  useEffect(() => {
    if (!quota) return
    const timer = window.setTimeout(reload, quota.reset_in_ms + 50)
    return () => window.clearTimeout(timer)
  }, [quota, reload])

  const settle = (attempt, result) => {
    if (!mounted.current) return
    if (result?.superLikeQuota) setSwipeQuota(result.superLikeQuota)
    setDismissed(old => new Set([...old, attempt.id]))
    setPending(null)
    if (result?.is_match) onMatch(result.match)
    if (!result) setFeedback({ text: 'Hồ sơ này hiện không khả dụng.' })
    else if (result.direction !== attempt.direction) setFeedback({ text: 'Hồ sơ này đã được xử lý ở một phiên khác.' })
    else if (result.direction === 'SUPER' && !result.is_match) setFeedback({ text: 'Đã gửi Thích nổi bật.' })
    if (visible.length <= 1 && discovery) reload()
    if (!discovery && !matches) {
      if (visible.length <= 1 && page > 1) setPage(page - 1)
      else reload()
    }
  }

  const check = async attempt => {
    try {
      const result = await dating.swipeStatus(attempt.id)
      if (result.direction) settle(attempt, result)
      else if (mounted.current) {
        setPending({ ...attempt, canRetry: true })
        setFeedback({ text: 'Chưa thấy lựa chọn được lưu. Bạn có thể thử lại.', error: true })
      }
    } catch (error) {
      if (!mounted.current) return
      if (error.status === 404) settle(attempt, null)
      else {
        setPending({ ...attempt, canRetry: false })
        setFeedback({ text: 'Chưa xác nhận được lựa chọn. Hãy kiểm tra lại.', error: true })
      }
    }
  }

  const submit = async (attempt, checkOnly = false) => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setFeedback(null)
    try {
      if (checkOnly) await check(attempt)
      else {
        try { settle(attempt, await dating.swipe(attempt.id, attempt.direction)) }
        catch (error) {
          if (!mounted.current) return
          const exhausted = quotaFromError(error)
          if (exhausted) {
            setSwipeQuota(exhausted)
            setPending(null)
            setFeedback({ text: 'Chưa gửi được Thích nổi bật vì hôm nay đã hết lượt.', error: true })
          } else if (error.status === 404) settle(attempt, null)
          else if (error.status === 409 || (uncertainWrite(error) && error.code !== 'RETRY_REQUIRED')) await check(attempt)
          else setFeedback({ text: error.message, error: true })
        }
      }
    } finally {
      lock.current = false
      if (mounted.current) setBusy(false)
    }
  }

  const recovery = <>
    {feedback && <p className={feedback.error ? 'dating-error' : 'dating-notice'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
    {pending && <div className="dating-inline-actions dating-recovery">
      <Button variant="secondary" disabled={busy} onClick={() => submit(pending, true)}>Kiểm tra lựa chọn</Button>
      {pending.canRetry && <Button disabled={busy} onClick={() => submit(pending)}>Thử lại lựa chọn</Button>}
    </div>}
    {busy && <p role="status">Đang xác nhận lựa chọn…</p>}
  </>
  return <section className="dating-content" aria-label={tabs.find(([id]) => id === view)[1]}>
    <div className="dating-list-bar">
      <div className="dating-list-context">{discovery ? <><span className="dating-live-dot" />Khám phá những kết nối mới</> :
        <><Icon name={matches ? 'message' : 'heart'} size={16} />{matches ? 'Những người đã tương hợp' : 'Dành một lời chào cho người thích bạn'}</>}</div>
      <button className="dating-icon-button" type="button" aria-label="Làm mới" title="Làm mới"
        onClick={reload} disabled={!result || busy || Boolean(pending)}><Icon name="refresh" size={18} /></button>
    </div>
    {!selected && recovery}
    {!result && <div className="dating-loading" role="status"><span className="dating-loading-heart"><Icon name="heart" /></span>Đang tìm những kết nối dành cho bạn…</div>}
    {result?.error && <p className="dating-error" role="alert">{result.error.message}</p>}
    {result?.value && (visible.length === 0 ? <EmptyState title={
      discovery ? 'Bạn đã xem hết gợi ý hiện tại' : matches ? 'Chưa có tương hợp ở đây' : 'Chưa có lượt thích mới ở đây'
    }>{discovery && <>
      {distanceRadius && <p className="dating-muted">Bạn có thể tăng bán kính {distanceRadius} km hoặc tắt bộ lọc khoảng cách.</p>}
      <Button variant="secondary" onClick={onProfile}>Điều chỉnh bộ lọc</Button>
    </>}</EmptyState> :
      matches ? <ul className="dating-match-list">{visible.map(match => <MatchCard match={match} key={match.match_id} onUnmatch={setUnmatch} />)}</ul> :
        discovery ? <div className="dating-discover-grid">
          <DatingProfileCard key={visible[0].dating_profile_id} profile={visible[0]}
            disabled={busy || Boolean(pending)} superLikeAvailable={quota?.remaining > 0}
            onSwipe={direction => submit({ id: visible[0].user.user_id, direction })} />
          {quota && <p className="dating-quota" role="status"><Icon name="spark" size={16} />
            <span>Thích nổi bật còn <strong>{quota.remaining}/{quota.limit}</strong> lượt hôm nay.
              {quota.remaining === 0 && ' Có lượt mới lúc 00:00 (giờ Việt Nam).'}</span>
          </p>}
        </div> : <div className="dating-likes-grid">
          {visible.map(profile => <button className="dating-like-tile" key={profile.dating_profile_id} type="button"
            aria-label={'Xem hồ sơ ' + profile.user.full_name} onClick={() => setSelectedId(profile.user.user_id)} disabled={busy || Boolean(pending)}>
            <DatingMedia media={profile.media.find(item => item.type === 'IMAGE')} name={profile.user.full_name} fallback={profile.user.avatar_url} />
            <span className={'dating-like-badge' + (profile.like_direction === 'SUPER' ? ' dating-like-badge--super' : '')}>
              <Icon name={profile.like_direction === 'SUPER' ? 'spark' : 'heart'} size={16} />
              <span>{profile.like_direction === 'SUPER' ? 'Thích nổi bật' : 'Đã thích bạn'}</span>
            </span>
            <span className="dating-like-caption"><strong>{profile.user.full_name}, {profile.age}</strong><span>Xem hồ sơ <Icon name="arrow" size={14} /></span></span>
          </button>)}
        </div>)}
    {selected && <IncomingProfileDialog key={selected.user.user_id} profile={selected} disabled={busy || Boolean(pending)}
      onClose={() => setSelectedId(null)} onSwipe={direction => submit({ id: selected.user.user_id, direction })}>{recovery}</IncomingProfileDialog>}
    {!discovery && (page > 1 || result?.value?.hasNext) && <div className="dating-pagination">
      <Button variant="secondary" disabled={busy || Boolean(pending) || page <= 1} onClick={() => setPage(page - 1)}>Trang trước</Button>
      <span>Trang {page}</span>
      <Button variant="secondary" disabled={busy || Boolean(pending) || !result?.value?.hasNext} onClick={() => setPage(page + 1)}>Trang sau</Button>
    </div>}
    {unmatch && <UnmatchDialog match={unmatch} onClose={() => setUnmatch(null)} onDone={() => {
      setUnmatch(null)
      setFeedback({ text: 'Đã hủy tương hợp.' })
      setPage(1)
      reload()
    }} />}
  </section>
}

const loadProfile = (_page, signal) => dating.profile(signal)

function DatingWorkspace({ user }) {
  const [params, setParams] = useSearchParams()
  const requested = params.get('tab')
  const tab = ['likes', 'matches', 'profile', 'filters'].includes(requested) ? requested : 'discover'
  const [override, setOverride] = useState(null)
  const [match, setMatch] = useState(null)
  const realtime = useContext(MessageRealtimeContext)
  useEffect(() => realtime?.listen(event => {
    if (event.kind === 'dating' && event.conversation_id) {
      setMatch(current => current?.conversation_id === event.conversation_id ? null : current)
    }
  }), [realtime])
  const { result, reload } = useDatingData(loadProfile, 1)
  const profile = override ? override.profile : result?.value
  const display = profile === null ? 'profile' : tab
  const toProfile = () => setParams({ tab: 'profile' })
  const toFilters = () => setParams({ tab: 'filters' })
  return <div className="dating-page">
    <aside className="dating-sidebar">
      <header className="dating-header">
        <span className="dating-header-icon"><Icon name="heart" size={25} /></span>
        <div><h1>Hẹn hò</h1><p>Một chút gần hơn.</p></div>
        {profile && <div className="dating-mobile-tools">
          <Link to="/dating?tab=profile" className="dating-icon-button" aria-label="Hồ sơ của bạn" aria-current={display === 'profile' ? 'page' : undefined}><Icon name="person" size={20} /></Link>
          <Link to="/dating?tab=filters" className="dating-icon-button" aria-label="Bộ lọc" aria-current={display === 'filters' ? 'page' : undefined}><Icon name="settings" size={20} /></Link>
        </div>}
      </header>
      {profile && <>
        <nav className="dating-tabs" aria-label="Mục Hẹn hò">
          {tabs.map(([id, title]) => <Link key={id} to={id === 'discover' ? '/dating' : '/dating?tab=' + id}
            aria-current={display === id ? 'page' : undefined}><span className="dating-nav-icon"><Icon name={tabIcons[id]} size={21} /></span><span>{title}</span></Link>)}
        </nav>
        <nav className="dating-tools" aria-label="Hồ sơ và tùy chọn Hẹn hò">
          <Link to="/dating?tab=profile" className="dating-self" aria-current={display === 'profile' ? 'page' : undefined}>
            <Avatar name={user.full_name} url={user.avatar_url} /><span><strong>Hồ sơ của bạn</strong><small>Xem và chỉnh sửa</small></span><Icon name="chevron" size={17} />
          </Link>
          <Link to="/dating?tab=filters" className="dating-filter-link" aria-current={display === 'filters' ? 'page' : undefined}>
            <span className="dating-nav-icon"><Icon name="settings" size={20} /></span><span>Bộ lọc gợi ý</span><Icon name="chevron" size={17} />
          </Link>
        </nav>
      </>}
      <div className="dating-sidebar-note"><span><Icon name="heart" size={18} />Cứ là chính bạn</span><p>Những kết nối ý nghĩa bắt đầu từ những điều chân thật.</p></div>
    </aside>
    <div className="dating-workspace">
      <header className="dating-workspace-heading"><div><h2>{headings[display][0]}</h2><p>{headings[display][1]}</p></div>
        {profile && display === 'discover' && <button type="button" className="dating-filter-button" aria-label="Bộ lọc" onClick={toFilters}><Icon name="settings" size={18} /><span>Bộ lọc</span></button>}
      </header>
    {!result && !override && <p className="dating-loading" role="status">Đang tải hồ sơ Hẹn hò…</p>}
    {result?.error && !override && <EmptyState title="Chưa thể mở Hẹn hò">
      <p role="alert">{result.error.message}</p>
      {result.error.status === 403 ? <Link className="button button--secondary" to="/profile">Xem hồ sơ cá nhân</Link> :
        <Button variant="secondary" onClick={reload}>Thử lại</Button>}
    </EmptyState>}
    {(result && !result.error || override) && (display === 'profile' || display === 'filters' ?
      <DatingProfileEditor key={(profile?.dating_profile_id || 'new') + display} profile={profile} mode={display} onChange={value => {
        setOverride({ profile: value })
        if (!profile && value) toProfile()
      }} /> :
      !profile.is_active && display !== 'matches' ? <EmptyState title="Hồ sơ đang tạm ẩn">
        <p>Bật hiển thị hồ sơ để tiếp tục khám phá hoặc xem lượt thích.</p>
        <Button onClick={toProfile}>Mở hồ sơ của bạn</Button>
      </EmptyState> :
        <DatingBrowse key={display} view={display} onMatch={setMatch} onProfile={toFilters}
          distanceRadius={profile.preferences.distance_filter_enabled ? profile.preferences.max_distance_km ?? 100 : null} />)}
    </div>
    {match && <MatchDialog match={match} viewer={user} onClose={() => setMatch(null)} />}
  </div>
}

export default function DatingPage() {
  const { user } = useAuth()
  if (!user?.user_id) return <EmptyState title="Cần hồ sơ cá nhân để dùng Hẹn hò">
    <Link className="button button--secondary" to="/profile">Mở trang cá nhân</Link>
  </EmptyState>
  return <DatingWorkspace key={user.user_id} user={user} />
}
