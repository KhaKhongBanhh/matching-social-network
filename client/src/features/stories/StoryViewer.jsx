import { useEffect, useEffectEvent, useRef, useState } from 'react'
import Avatar from '../../components/ui/Avatar.jsx'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import StoryDialog from './StoryDialog.jsx'
import StoryReplyBar from './StoryReplyBar.jsx'
import MusicPlayer from '../music/MusicPlayer.jsx'

const timeFormat = new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })

function StoryMedia({ story, service, group, onViewed, position, next, interacting }) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(null)
  const [loadedAttempt, setLoadedAttempt] = useState(-1)
  const [videoProgress, setVideoProgress] = useState(0)
  const [paused, setPaused] = useState(false)
  const [pageHidden, setPageHidden] = useState(() => document.hidden)
  const [reduceMotion, setReduceMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const commitView = useRef(null)
  const video = useRef(null)
  const imageClock = useRef(0)
  const [musicElapsed, setMusicElapsed] = useState(0)
  const advanceMusicStory = useEffectEvent(() => next?.())
  const mine = group.is_mine
  const name = group.user.full_name || 'Thành viên Gần'
  const total = group.stories.length
  const isVideo = story.media_type === 'VIDEO'
  const ready = loadedAttempt === attempt && Boolean(result?.url)
  const autoAdvance = !mine && !reduceMotion

  useEffect(() => {
    if (!story.music || isVideo || !ready || !autoAdvance || paused || pageHidden || interacting) return
    let previous = performance.now()
    const timer = setInterval(() => {
      const now = performance.now()
      imageClock.current += (now - previous) / 1000
      previous = now
      setMusicElapsed(Math.min(imageClock.current, story.music.clip_duration))
      if (imageClock.current >= story.music.clip_duration) {
        clearInterval(timer)
        advanceMusicStory()
      }
    }, 100)
    return () => clearInterval(timer)
  }, [story.music, isVideo, ready, autoAdvance, paused, pageHidden, interacting])

  useEffect(() => {
    if (interacting) video.current?.pause()
  }, [interacting])

  useEffect(() => {
    const preferences = window.matchMedia('(prefers-reduced-motion: reduce)')
    function onPreference(event) { setReduceMotion(event.matches) }
    function onVisibility() {
      setPageHidden(document.hidden)
      if (document.hidden) video.current?.pause()
    }
    preferences.addEventListener('change', onPreference)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      preferences.removeEventListener('change', onPreference)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    let url
    const key = attempt

    service.media(story.story_id, signal).then(blob => {
      if (signal.aborted) return
      const kind = story.media_type === 'VIDEO' ? 'video' : 'image'
      if (!blob.size || !blob.type.startsWith(`${kind}/`)) throw new Error('Định dạng tin không được hỗ trợ.')
      url = URL.createObjectURL(blob)
      setResult({ url, key })
    }).catch(error => {
      if (!signal.aborted) setResult({ key, error: error.status === 404 ? 'Tin không còn khả dụng.' : 'Không tải được ảnh hoặc video.' })
    })

    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [story.story_id, story.media_type, service, attempt])

  useEffect(() => () => commitView.current?.abort(), [])

  function recordView() {
    setLoadedAttempt(attempt)
    if (mine || story.is_viewed || commitView.current) return
    const controller = new AbortController()
    commitView.current = controller
    service.viewed(story.story_id, controller.signal).then(() => {
      if (!controller.signal.aborted) onViewed(story.story_id)
    }).catch(() => {
      if (commitView.current === controller) commitView.current = null
    })
  }

  const current = result?.key === attempt ? result : null
  function mediaError() {
    setResult({ key: attempt, error: 'Thiết bị chưa phát được tệp này.' })
  }

  function goNext(event) {
    if (autoAdvance && !pageHidden && !paused && !interacting && !event.currentTarget.closest('[data-closing]')) next?.()
  }

  return <div className="story-frame">
    <div className="story-playback">
      <div className="story-progress" aria-hidden="true">
        {Array.from({ length: total }, (_, index) => (
          <span key={index}>
            {index < position && <span className="story-progress-full" />}
            {index === position && ready && <span key={attempt}
              className={!isVideo && autoAdvance && !story.music ? 'story-progress-timed' : undefined}
              style={isVideo ? { transform: `scaleX(${videoProgress})` }
                : story.music && autoAdvance ? { transform: `scaleX(${musicElapsed / story.music.clip_duration})` }
                : autoAdvance ? { animationPlayState: paused || pageHidden || interacting ? 'paused' : 'running' } : { transform: 'scaleX(1)' }}
              onAnimationEnd={goNext} />}
          </span>
        ))}
      </div>
      <div className="story-byline">
        <Avatar name={name} url={group.user.avatar_url} />
        <div className="story-author">
          <h3>{mine ? 'Tin của bạn' : name}</h3>
          {Number.isFinite(Date.parse(story.created_at)) &&
            <time dateTime={story.created_at}>{timeFormat.format(new Date(story.created_at))}</time>}
        </div>
        <span className="story-position" aria-live="polite">{position + 1} / {total}</span>
        {!isVideo && autoAdvance && <Button variant="secondary" className="story-icon-button" disabled={!ready}
          aria-label={paused ? 'Phát tiếp' : 'Tạm dừng'} onClick={() => setPaused(value => !value)}>
          <Icon name={paused ? 'play' : 'pause'} size={17} />
        </Button>}
      </div>
    </div>
    <div className="story-visual">
      {!current && <p role="status">Đang tải tin…</p>}
      {current?.error && <div className="story-visual-error" role="alert">
        <p>{current.error}</p>
        <Button variant="secondary" onClick={() => { setVideoProgress(0); setAttempt(key => key + 1) }}>Thử tải lại</Button>
      </div>}
      {current?.url && (isVideo
        ? <video ref={video} src={current.url} controls playsInline muted={Boolean(story.music) || autoAdvance} autoPlay={autoAdvance && !pageHidden && !interacting}
          data-music-group={`story:${story.story_id}`} onVolumeChange={event => { if (story.music) event.currentTarget.muted = true }}
          preload="metadata" aria-label="Video trong tin" onLoadedMetadata={recordView} onError={mediaError}
          onTimeUpdate={event => {
            const { currentTime, duration } = event.currentTarget
            if (Number.isFinite(duration) && duration > 0) setVideoProgress(Math.min(currentTime / duration, 1))
          }} onEnded={goNext} />
        : <img src={current.url} alt="Ảnh trong tin" draggable={false} onLoad={recordView} onError={mediaError} />)}
    </div>
    {story.music && ready && <MusicPlayer key={`${story.story_id}:${story.music.track_id}`} music={story.music} loop={isVideo}
      suspended={pageHidden || paused || interacting} clock={isVideo || !autoAdvance ? undefined : musicElapsed}
      videoRef={isVideo ? video : undefined} mediaGroup={`story:${story.story_id}`} />}
  </div>
}

function StoryViewers({ storyId, service }) {
  const [request, setRequest] = useState({ page: 1 })
  const [state, setState] = useState(null)
  const { page } = request
  const loading = state?.request !== request

  useEffect(() => {
    const controller = new AbortController()
    service.viewers(storyId, page, controller.signal).then(({ data, meta }) => {
      if (controller.signal.aborted) return
      if (!Array.isArray(data)) throw new Error('Không đọc được danh sách người xem.')
      setState(previous => ({
        request,
        rows: page === 1 ? data : [...(previous?.rows || []), ...data],
        more: Boolean(meta?.has_next),
      }))
    }).catch(error => {
      if (!controller.signal.aborted) setState(previous => ({
        request, rows: previous?.rows || [], error: error.message,
      }))
    })
    return () => controller.abort()
  }, [storyId, service, request, page])

  return <section className="story-viewers" aria-label="Danh sách người xem">
    <h3>Người xem</h3>
    {state?.rows.length > 0 && <ul>{state.rows.map(({ viewer, viewed_at, view_id }) =>
      <li key={view_id}>
        <Avatar url={viewer?.avatar_url} name={viewer?.full_name} />
        <span>{viewer?.full_name || 'Thành viên Gần'}</span>
        {Number.isFinite(Date.parse(viewed_at)) && <time dateTime={viewed_at}>{timeFormat.format(new Date(viewed_at))}</time>}
      </li>)}</ul>}
    {loading && <p role="status">Đang tải người xem…</p>}
    {!loading && state?.error && <div role="alert"><p>{state.error}</p><Button variant="secondary"
      onClick={() => setRequest({ page })}>Thử tải lại</Button></div>}
    {!loading && !state?.error && !state?.rows.length && <p>Chưa có lượt xem.</p>}
    {!loading && state?.more && <Button variant="secondary" onClick={() => setRequest({ page: page + 1 })}>Xem thêm</Button>}
  </section>
}

function StoryItem({ story, group, service, onRemoved, onViewed, onBusy, position, next }) {
  const [viewers, setViewers] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [replyEditing, setReplyEditing] = useState(false)
  const [replyBusy, setReplyBusy] = useState(false)
  const removeRequest = useRef(null)
  useEffect(() => () => removeRequest.current?.abort(), [])

  async function remove() {
    if (removeRequest.current) return
    const controller = new AbortController()
    removeRequest.current = controller
    setDeleting(true)
    setError('')
    onBusy(true)
    try {
      await service.remove(story.story_id, controller.signal)
      if (!controller.signal.aborted) onRemoved(story.story_id)
    } catch (error) {
      if (controller.signal.aborted) return
      if (error.status === 404) onRemoved(story.story_id)
      else setError(error.message || 'Chưa xóa được tin. Vui lòng thử lại.')
    } finally {
      removeRequest.current = null
      if (!controller.signal.aborted) {
        setDeleting(false)
        onBusy(false)
      }
    }
  }

  return <>
    <StoryMedia story={story} group={group} service={service} onViewed={onViewed} position={position}
      next={next} interacting={replyEditing || replyBusy} />
    <footer className="story-details">
      {story.caption && <p className="story-caption">{story.caption}</p>}
      {group.is_mine && <div className="story-owner-actions">
        {confirm ? <div className="story-delete-confirm">
          <p>Bạn muốn xóa tin này?</p>
          {error && <p className="story-error" role="alert">{error}</p>}
          <Button variant="secondary" onClick={() => { setConfirm(false); setError('') }} disabled={deleting}>Hủy</Button>
          <Button variant="danger" onClick={remove} disabled={deleting}>{deleting ? 'Đang xóa…' : 'Xóa tin này'}</Button>
        </div> : <>
          <Button variant="secondary" aria-expanded={viewers} onClick={() => setViewers(value => !value)}><Icon name="eye" size={17} />Người xem</Button>
          <Button variant="secondary" className="story-delete" onClick={() => { setViewers(false); setConfirm(true) }}>Xóa tin</Button>
        </>}
      </div>}
      {viewers && <StoryViewers storyId={story.story_id} service={service} />}
      {!group.is_mine && <StoryReplyBar storyId={story.story_id} service={service} onEditing={setReplyEditing}
        onBusy={value => { setReplyBusy(value); onBusy(value) }} />}
    </footer>
  </>
}

export default function StoryViewer({ group, groups, storyId, previousId, nextId, service, triggerRef, onClose, onMove, onViewed, onRemoved }) {
  const [busyStory, setBusyStory] = useState(null)
  const activeEntry = useRef(null)
  const index = group?.stories.findIndex(story => story.story_id === storyId) ?? -1
  const story = group?.stories[index]
  const activeUserId = group?.user.user_id
  const blocked = Boolean(story) && busyStory === storyId

  useEffect(() => {
    activeEntry.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [activeUserId])

  function onKey(event) {
    if (event.target.closest('video, .story-response') || event.altKey || event.ctrlKey || event.metaKey) return
    const target = event.key === 'ArrowLeft' ? previousId : event.key === 'ArrowRight' ? nextId : null
    if (target) {
      event.preventDefault()
      onMove(target)
    }
  }

  return <StoryDialog title="Tin 24 giờ" triggerRef={triggerRef} onClose={onClose} onKey={onKey} busy={blocked} viewer>
    <div className="story-screen">
      <div className="story-stage">
        <div className="story-player">
          {story ?
            <StoryItem key={storyId} story={story} group={group} service={service}
              position={index} next={nextId ? () => onMove(nextId) : null}
              onRemoved={onRemoved} onViewed={onViewed} onBusy={value => {
                setBusyStory(current => value ? storyId : current === storyId ? null : current)
              }} />
            : <p className="story-unavailable" role="status">Tin này không còn khả dụng.</p>}
          <Button variant="secondary" className="story-icon-button story-skip story-skip--previous"
            aria-label="Tin trước" disabled={blocked || !previousId} onClick={() => onMove(previousId)}>
            <Icon name="back" size={20} />
          </Button>
          <Button variant="secondary" className="story-icon-button story-skip story-skip--next"
            aria-label="Tin tiếp" disabled={blocked || !nextId} onClick={() => onMove(nextId)}>
            <Icon name="arrow" size={20} />
          </Button>
        </div>
      </div>
      {groups.length > 0 && <nav className="story-queue" aria-label="Danh sách tin">
        <h3>Danh sách tin</h3>
        <ul>
          {groups.map(item => {
            const name = item.is_mine ? 'Tin của bạn' : item.user.full_name || 'Thành viên Gần'
            const current = item.user.user_id === activeUserId
            const first = item.stories.find(entry => !entry.is_viewed) || item.stories[0]
            return <li key={item.user.user_id}>
              <Button ref={current ? activeEntry : null} variant="secondary" className="story-queue-entry" aria-current={current ? 'true' : undefined}
                data-unseen={item.has_unviewed} disabled={blocked}
                onClick={() => { if (!current) onMove(first.story_id) }}>
                <span className="story-ring"><Avatar name={item.user.full_name} url={item.user.avatar_url} /></span>
                <span className="story-queue-label">
                  <strong>{name}</strong>
                  <small>{current ? 'Đang xem' : item.has_unviewed ? 'Có tin mới' : `${item.stories.length} tin`}</small>
                </span>
              </Button>
            </li>
          })}
        </ul>
      </nav>}
    </div>
  </StoryDialog>
}
