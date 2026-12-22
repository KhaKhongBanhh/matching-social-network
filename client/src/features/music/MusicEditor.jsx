import { useEffect, useId, useRef, useState } from 'react'
import { useAuth } from '../auth/useAuth.js'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import MusicPlayer from './MusicPlayer.jsx'
import { musicTime } from './music.js'
import './music.css'

export default function MusicEditor({ value, onChange, disabled = false }) {
  const { request } = useAuth()
  const id = useId(), trigger = useRef(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ tracks: [], status: 'idle', more: false })
  const [candidate, setCandidate] = useState(null)

  useEffect(() => {
    if (!open || disabled) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      setResult(previous => ({ ...previous, status: 'loading', error: null }))
      request('/v1/music/tracks', { auth: true, signal: controller.signal, query: { q: query.trim(), page } })
        .then(payload => {
          if (controller.signal.aborted) return
          if (!Array.isArray(payload.data)) throw new Error('Chưa đọc được danh sách nhạc.')
          setResult(previous => ({ tracks: page === 1 ? payload.data : [...new Map([...previous.tracks, ...payload.data].map(track => [track.track_id, track])).values()],
            status: 'ready', more: Boolean(payload.meta?.has_next) }))
        }).catch(error => {
          if (!controller.signal.aborted) setResult(previous => ({ ...previous, status: 'error', error: error.message || 'Chưa tải được nhạc.' }))
        })
    }, 500)
    return () => { clearTimeout(timer); controller.abort() }
  }, [open, disabled, query, page, attempt, request])

  const close = () => { setOpen(false); trigger.current?.focus() }
  return <section className="music-editor" aria-label="Nhạc đính kèm">
    <div className="music-editor-toolbar">
      <Button ref={trigger} variant="secondary" disabled={disabled} aria-expanded={open} aria-controls={`${id}-panel`}
        onClick={() => { setCandidate(value || null); setOpen(previous => !previous) }}>
        <Icon name="music" size={18} />{value ? 'Đổi nhạc' : 'Thêm nhạc'}
      </Button>
      {value && <Button variant="secondary" disabled={disabled} onClick={() => { onChange(null); setCandidate(null); close() }}>Gỡ nhạc</Button>}
    </div>
    {value && !open && <MusicPlayer key={`${value.track_id}:${value.start}:${value.clip_duration}`} music={value} suspended={disabled} />}
    {open && <div id={`${id}-panel`} className="music-picker">
      <div className="music-picker-heading"><h3>Chọn nhạc</h3><Button variant="secondary" aria-label="Đóng chọn nhạc" onClick={close}><Icon name="close" size={18} /></Button></div>
      <p className="music-hint">Nhạc từ Jamendo · Danh mục CC BY cho bài viết và tin.</p>
      <label className="music-field" htmlFor={`${id}-search`}>Tên bài hoặc nghệ sĩ</label>
      <input id={`${id}-search`} type="search" maxLength={100} value={query} placeholder="Tìm nhạc…" disabled={disabled}
        onChange={event => { setQuery(event.target.value); setPage(1); setResult({ tracks: [], status: 'idle', more: false }) }} />
      {result.status === 'loading' && <p className="music-hint" role="status">Đang tìm nhạc…</p>}
      {result.status === 'error' && <div className="music-error" role="alert"><p>{result.error}</p><Button variant="secondary" onClick={() => setAttempt(value => value + 1)}>Thử lại</Button></div>}
      {result.status === 'ready' && !result.tracks.length && <p className="music-hint" role="status">Không có bài phù hợp. Thử tên khác hoặc xóa từ khóa.</p>}
      <ul className="music-results">{result.tracks.map(track => <li key={track.track_id}>
        <button type="button" className="music-result" disabled={disabled} aria-pressed={candidate?.track_id === track.track_id}
          onClick={() => setCandidate({ ...track, start: 0, clip_duration: Math.min(15, track.duration) })}>
          {track.image_url ? <img src={track.image_url} referrerPolicy="no-referrer" alt="" loading="lazy" /> : <span className="music-cover"><Icon name="music" /></span>}
          <span className="music-track-copy"><strong>{track.title}</strong><span>{track.artist}</span></span>
          <span className="music-result-duration">{musicTime(track.duration)}</span>
          {candidate?.track_id === track.track_id && <Icon name="check" size={18} />}
        </button>
      </li>)}</ul>
      {result.more && <Button variant="secondary" disabled={result.status === 'loading' || disabled} onClick={() => setPage(page => page + 1)}>Xem thêm nhạc</Button>}
      {candidate && <div className="music-clip-editor">
        <h3>Chọn đoạn nhạc</h3>
        <label className="music-field" htmlFor={`${id}-start`}>Bắt đầu tại {musicTime(candidate.start)}</label>
        <input id={`${id}-start`} type="range" min="0" max={Math.max(0, candidate.duration - candidate.clip_duration)} step="1" value={candidate.start} disabled={disabled}
          onChange={event => setCandidate({ ...candidate, start: Number(event.target.value) })} />
        <div className="music-range-ends"><span>0:00</span><span>{musicTime(candidate.duration - candidate.clip_duration)}</span></div>
        <div className="music-clip-fields">
          <label>Giây bắt đầu<input type="number" min="0" max={candidate.duration - candidate.clip_duration} value={candidate.start} disabled={disabled}
            onChange={event => setCandidate({ ...candidate, start: Math.max(0, Math.min(candidate.duration - candidate.clip_duration, Math.floor(Number(event.target.value) || 0))) })} /></label>
          <label>Thời lượng (giây)<input type="number" min="5" max={Math.min(30, candidate.duration)} value={candidate.clip_duration} disabled={disabled}
            onChange={event => {
              const duration = Math.max(5, Math.min(30, candidate.duration, Math.floor(Number(event.target.value) || 5)))
              setCandidate({ ...candidate, clip_duration: duration, start: Math.min(candidate.start, candidate.duration - duration) })
            }} /></label>
        </div>
        <MusicPlayer key={`${candidate.track_id}:${candidate.start}:${candidate.clip_duration}`} music={candidate} preview suspended={disabled} />
        <Button disabled={disabled} onClick={() => { onChange(candidate); close() }}>Dùng đoạn này</Button>
      </div>}
    </div>}
  </section>
}
