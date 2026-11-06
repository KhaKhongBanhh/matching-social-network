import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Avatar from '../../components/ui/Avatar.jsx'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { useAuth } from '../auth/useAuth.js'
import { MessageRealtimeContext } from '../messages/messageRealtimeContext.js'
import DatingMedia from './DatingMedia.jsx'
import DatingProfileEditor from './DatingProfileEditor.jsx'
import { dating, uncertainWrite } from './datingService.js'
import './dating.css'

const tabs = [
  ['discover', 'Khám phá'],
  ['likes', 'Đã thích bạn'],
  ['matches', 'Tương hợp'],
]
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

function ProfileCard({ profile, incoming, disabled, onSwipe }) {
  const [index, setIndex] = useState(0)
  const { user, media, bio, age } = profile
  const superLike = incoming && profile.like_direction === 'SUPER'
  return <article className="dating-card">
    <div className="dating-card-photo">
      <DatingMedia key={media[index]?.media_id ?? 'fallback'} media={media[index]} name={user.full_name} fallback={user.avatar_url} />
      {media.length > 1 && <div className="dating-carousel" aria-label="Ảnh hồ sơ">
        <button type="button" aria-label="Ảnh trước" disabled={index === 0} onClick={() => setIndex(index - 1)}><Icon name="chevron" /></button>
        <span aria-live="polite">{index + 1} / {media.length}</span>
        <button type="button" aria-label="Ảnh tiếp theo" disabled={index >= media.length - 1} onClick={() => setIndex(index + 1)}><Icon name="chevron" /></button>
      </div>}
    </div>
    <div className="dating-card-info">
      {incoming && <span className={superLike ? 'dating-tag dating-tag--super' : 'dating-tag'}>
        {superLike ? <><Icon name="spark" />Thích nổi bật</> : 'Đã thích bạn'}
      </span>}
      <h2>{user.full_name}, {age}</h2>
      <p className="dating-bio">{bio || 'Chưa có lời giới thiệu.'}</p>
      {!incoming && Number.isFinite(profile.distance_km) && <p className="dating-muted">
        {profile.distance_km === 0 ? 'Cùng khu vực' : `Cách khoảng ${profile.distance_km} km`}
      </p>}
      {profile.mutual_friends_count > 0 && <p className="dating-muted">{profile.mutual_friends_count} bạn chung</p>}
      <div className={incoming ? 'dating-card-actions' : 'dating-card-actions dating-card-actions--discover'}>
        <Button variant="secondary" onClick={() => onSwipe('LEFT')} disabled={disabled}><Icon name="close" />Bỏ qua</Button>
        {!incoming && <Button variant="secondary" className="dating-super-button" onClick={() => onSwipe('SUPER')} disabled={disabled}>
          <Icon name="spark" />Thích nổi bật
        </Button>}
        <Button onClick={() => onSwipe('RIGHT')} disabled={disabled}><Icon name="heart" />{incoming ? 'Thích lại' : 'Thích'}</Button>
      </div>
    </div>
  </article>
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
    <strong>{peer.full_name}</strong>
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
  return <dialog ref={dialog} className="dating-dialog" aria-labelledby="dating-match-title" onCancel={event => { event.preventDefault(); onClose() }}>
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
  const [unmatch, setUnmatch] = useState(null)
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

  const settle = (attempt, result) => {
    if (!mounted.current) return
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
          if (error.status === 404) settle(attempt, null)
          else if (error.status === 409 || (uncertainWrite(error) && error.code !== 'RETRY_REQUIRED')) await check(attempt)
          else setFeedback({ text: error.message, error: true })
        }
      }
    } finally {
      lock.current = false
      if (mounted.current) setBusy(false)
    }
  }

  return <section className="dating-content" aria-label={tabs.find(([id]) => id === view)[1]}>
    <div className="dating-list-bar">
      <p className="dating-muted">{discovery ? 'Xem từng hồ sơ và chọn người bạn muốn làm quen.' :
        matches ? 'Những người đã thích lại bạn.' : 'Những người đã thích bạn đang chờ bạn phản hồi.'}</p>
      <Button variant="secondary" onClick={reload} disabled={!result || busy || Boolean(pending)}><Icon name="refresh" />Làm mới</Button>
    </div>
    {feedback && <p className={feedback.error ? 'dating-error' : 'dating-notice'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
    {pending && <div className="dating-inline-actions dating-recovery">
      <Button variant="secondary" disabled={busy} onClick={() => submit(pending, true)}>Kiểm tra lựa chọn</Button>
      {pending.canRetry && <Button disabled={busy} onClick={() => submit(pending)}>Thử lại lựa chọn</Button>}
    </div>}
    {busy && <p role="status">Đang xác nhận lựa chọn…</p>}
    {!result && <p className="dating-loading" role="status">Đang tải…</p>}
    {result?.error && <p className="dating-error" role="alert">{result.error.message}</p>}
    {result?.value && (visible.length === 0 ? <EmptyState title={
      discovery ? 'Bạn đã xem hết gợi ý hiện tại' : matches ? 'Chưa có tương hợp ở đây' : 'Chưa có lượt thích mới ở đây'
    }>{discovery && <>
      {distanceRadius && <p className="dating-muted">Bạn có thể tăng bán kính {distanceRadius} km hoặc tắt bộ lọc khoảng cách.</p>}
      <Button variant="secondary" onClick={onProfile}>Điều chỉnh bộ lọc</Button>
    </>}</EmptyState> :
      matches ? <ul className="dating-match-list">{visible.map(match => <MatchCard match={match} key={match.match_id} onUnmatch={setUnmatch} />)}</ul> :
        <div className={discovery ? 'dating-discover-grid' : 'dating-likes-grid'}>
          {(discovery ? visible.slice(0, 1) : visible).map(profile => <ProfileCard key={profile.dating_profile_id} profile={profile}
            incoming={!discovery} disabled={busy || Boolean(pending)} onSwipe={direction => submit({ id: profile.user.user_id, direction })} />)}
        </div>)}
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
  const tab = ['likes', 'matches', 'profile'].includes(requested) ? requested : 'discover'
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
  return <div className="dating-page">
    <header className="dating-header">
      <div className="dating-header-icon"><Icon name="heart" /></div>
      <div><p className="eyebrow">GẶP GỠ THEO NHỊP CỦA BẠN</p><h1>Hẹn hò</h1></div>
      {profile && <Button className="dating-profile-button" variant="secondary" aria-pressed={display === 'profile'} onClick={toProfile}>
        <Icon name="person" />Hồ sơ của bạn
      </Button>}
    </header>
    {profile && <nav className="dating-tabs" aria-label="Mục Hẹn hò">
      {tabs.map(([id, title]) => <Link key={id} to={id === 'discover' ? '/dating' : '/dating?tab=' + id}
        aria-current={display === id ? 'page' : undefined}>{title}</Link>)}
    </nav>}
    {!result && !override && <p className="dating-loading" role="status">Đang tải hồ sơ Hẹn hò…</p>}
    {result?.error && !override && <EmptyState title="Chưa thể mở Hẹn hò">
      <p role="alert">{result.error.message}</p>
      {result.error.status === 403 ? <Link className="button button--secondary" to="/profile">Xem hồ sơ cá nhân</Link> :
        <Button variant="secondary" onClick={reload}>Thử lại</Button>}
    </EmptyState>}
    {(result && !result.error || override) && (display === 'profile' ?
      <DatingProfileEditor key={profile?.dating_profile_id || 'new'} profile={profile} onChange={value => {
        setOverride({ profile: value })
        if (!profile && value) toProfile()
      }} /> :
      !profile.is_active && display !== 'matches' ? <EmptyState title="Hồ sơ đang tạm ẩn">
        <p>Bật hiển thị hồ sơ để tiếp tục khám phá hoặc xem lượt thích.</p>
        <Button onClick={toProfile}>Mở hồ sơ của bạn</Button>
      </EmptyState> :
        <DatingBrowse key={display} view={display} onMatch={setMatch} onProfile={toProfile}
          distanceRadius={profile.preferences.distance_filter_enabled ? profile.preferences.max_distance_km ?? 100 : null} />)}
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
