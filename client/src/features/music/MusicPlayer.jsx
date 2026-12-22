import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/useAuth.js'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { clipPosition, musicTime } from './music.js'
import './mediaCoordinator.js'
import './music.css'

export default function MusicPlayer({ music, loop = false, suspended = false, clock, videoRef, mediaGroup, preview = false }) {
  const { request } = useAuth()
  const audio = useRef(null), pending = useRef(null), intent = useRef(false)
  const [state, setState] = useState('idle')
  const [error, setError] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const syncClock = useRef(clock)
  const currentMusic = useRef(music)
  useEffect(() => { syncClock.current = clock; currentMusic.current = music }, [clock, music])

  useEffect(() => {
    const node = audio.current
    return () => {
      pending.current?.abort()
      node.pause()
      node.removeAttribute('src')
      node.load()
    }
  }, [])

  useEffect(() => {
    const node = audio.current
    if (suspended) node.pause()
    else if (intent.current && node.src && (!videoRef?.current || !videoRef.current.paused)) {
      node.play().catch(failure => { if (failure.name !== 'AbortError') intent.current = false; setState('paused') })
    }
  }, [suspended, videoRef])

  useEffect(() => {
    const node = audio.current, video = videoRef?.current
    if (!video) return
    const sync = () => {
      if (!node.src || !node.readyState) return
      const target = clipPosition(currentMusic.current, video.currentTime)
      if (Math.abs(node.currentTime - target) > .4) node.currentTime = target
    }
    const pause = () => node.pause()
    const resume = () => {
      sync()
      if (intent.current && node.src) node.play().catch(failure => { if (failure.name !== 'AbortError') intent.current = false; setState('paused') })
    }
    for (const event of ['timeupdate', 'seeking']) video.addEventListener(event, sync)
    video.addEventListener('pause', pause)
    video.addEventListener('ended', pause)
    video.addEventListener('play', resume)
    return () => {
      for (const event of ['timeupdate', 'seeking']) video.removeEventListener(event, sync)
      video.removeEventListener('pause', pause)
      video.removeEventListener('ended', pause)
      video.removeEventListener('play', resume)
    }
  }, [videoRef])

  useEffect(() => {
    const node = audio.current
    if (!Number.isFinite(clock) || !node.readyState || node.paused) return
    const target = clipPosition(music, clock)
    if (Math.abs(node.currentTime - target) > .4) node.currentTime = target
  }, [clock, music])

  async function toggle() {
    const node = audio.current
    if (pending.current || suspended) return
    if (!node.paused) { intent.current = false; node.pause(); return }
    setError('')
    const controller = new AbortController()
    pending.current = controller
    setState('loading')
    try {
      if (!node.getAttribute('src')) {
        const track = preview && music.audio_url ? music : (await request(`/v1/music/tracks/${encodeURIComponent(music.track_id)}`, { auth: true, signal: controller.signal })).data
        if (!track?.audio_url || track.duration < music.start + music.clip_duration) throw new Error('Nhạc hiện không khả dụng. Hãy chọn bài khác hoặc thử lại sau.')
        if (controller.signal.aborted) return
        node.src = track.audio_url
      }
      if (controller.signal.aborted) return
      const progress = videoRef?.current?.currentTime ?? syncClock.current
      node.currentTime = Number.isFinite(progress) ? clipPosition(music, progress)
        : node.currentTime >= music.start && node.currentTime < music.start + music.clip_duration ? node.currentTime : music.start
      intent.current = true
      if (videoRef?.current?.paused) await videoRef.current.play()
      await node.play()
      if (controller.signal.aborted) node.pause()
    } catch (failure) {
      // Video pause/seeking may interrupt an in-flight play(). Keep the user's
      // sound choice so native video Play can resume it; the music toggle itself
      // explicitly clears intent when the user turns music off.
      if (failure.name !== 'AbortError') intent.current = false
      if (!controller.signal.aborted) {
        setState('paused')
        setError(failure.name === 'AbortError' ? '' : failure.name === 'NotAllowedError'
          ? 'Chạm Phát nhạc lần nữa để bật tiếng.' : failure.name === 'ApiError'
            ? failure.message : 'Không phát được nhạc. Hãy thử lại.')
      }
    } finally { if (pending.current === controller) pending.current = null }
  }

  return <div className={`music-player${preview ? ' music-player--preview' : ''}`}>
    <div className="music-player-main">
      <Button variant="secondary" className="music-play" onClick={toggle} disabled={state === 'loading' || suspended}
        aria-label={`${state === 'playing' ? 'Tạm dừng nhạc' : 'Phát nhạc'}: ${music.title}`}>
        <Icon name={state === 'playing' ? 'pause' : 'play'} size={18} />
      </Button>
      <div className="music-track-copy"><strong>{music.title}</strong><span>{music.artist} · {music.clip_duration} giây</span></div>
      <span className="music-elapsed">{musicTime(elapsed)}</span>
    </div>
    <div className="music-credits"><a href={music.source_url} target="_blank" rel="noopener noreferrer">Nghe trên Jamendo</a>
      <span> · </span><a href={music.license_url} target="_blank" rel="noopener noreferrer">CC BY</a><span> · Đoạn trích</span></div>
    {state === 'loading' && <p className="music-hint" role="status">Đang tải nhạc…</p>}
    {error && <p className="music-error" role="alert">{error}</p>}
    <audio ref={audio} preload="none" data-music-group={mediaGroup} onPlay={() => setState('playing')} onPause={() => setState('paused')}
      onLoadedMetadata={() => {
        const progress = videoRef?.current?.currentTime ?? syncClock.current
        audio.current.currentTime = Number.isFinite(progress) ? clipPosition(music, progress) : music.start
      }} onError={() => {
        intent.current = false
        setState('paused')
        setError('Nhạc hiện không khả dụng. Bạn vẫn có thể xem nội dung.')
        audio.current.removeAttribute('src')
      }} onTimeUpdate={() => {
        const node = audio.current
        setElapsed(Math.max(0, Math.min(music.clip_duration, node.currentTime - music.start)))
        if (node.currentTime >= music.start + music.clip_duration - .05) {
          if (loop) node.currentTime = music.start
          else { intent.current = false; node.pause(); node.currentTime = music.start; setElapsed(0) }
        }
      }} onEnded={() => {
        if (loop && intent.current && !suspended) { audio.current.currentTime = music.start; audio.current.play().catch(() => setState('paused')) }
        else { intent.current = false; setState('paused') }
      }} />
  </div>
}
