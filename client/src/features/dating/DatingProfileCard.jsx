import { useCallback, useEffect, useRef, useState } from 'react'
import { MapPin } from 'lucide-react'
import Icon from '../../components/ui/Icon.jsx'
import DatingMedia from './DatingMedia.jsx'
import ReportButton from '../safety/ReportButton.jsx'
import { describeDatingMatchReasons } from './datingMatchReasons.js'
import { useCardObservation } from './useCardObservation.js'

export default function DatingProfileCard({ profile, catalog, incoming = false, preview = false, disabled, confirming, superLikeAvailable, onSwipe, cardRef, showMatchReasons = false, observations, presentation }) {
  const [selection, setSelection] = useState({ shownId: null, requestedId: null, previousId: null, failed: false })
  const stage = useRef(null)
  useCardObservation(stage, observations, presentation, !disabled && !preview)
  const { user, media, bio, age } = profile
  const index = Math.max(0, media.findIndex(item => item.media_id === selection.shownId))
  const current = media[index]
  const requestedIndex = media.findIndex(item => item.media_id === selection.requestedId)
  const pending = !selection.failed && requestedIndex !== index ? media[requestedIndex] : undefined
  const previous = media.find(item => item.media_id === selection.previousId)
  const navigationIndex = requestedIndex >= 0 ? requestedIndex : index
  const superLike = incoming && profile.like_direction === 'SUPER'
  const reasons = showMatchReasons && !incoming && !preview ? describeDatingMatchReasons(profile, catalog) : []
  const goal = catalog?.goalsById.get(profile.dating_goal)
  const tags = (profile.interest_tags ?? []).flatMap(id => {
    const label = catalog?.tagsById.get(id)
    return label ? [{ id, label }] : []
  })

  const finishFade = useCallback(() => {
    setSelection(state => state.previousId === null ? state : { ...state, previousId: null })
  }, [])
  useEffect(() => {
    if (!previous) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const stopIfReduced = ({ matches }) => { if (matches) finishFade() }
    motion.addEventListener('change', stopIfReduced)
    stopIfReduced(motion)
    return () => motion.removeEventListener('change', stopIfReduced)
  }, [finishFade, previous])

  function select(next) {
    const id = media[next]?.media_id
    if (!id || (next === navigationIndex && !selection.failed)) return
    if (current?.type === 'VIDEO') stage.current?.querySelector('.dating-card-media--active video')?.pause()
    setSelection(state => ({ ...state, requestedId: id === current?.media_id ? null : id, previousId: null, failed: false }))
  }

  function showMedia(item) {
    const fade = item.type === 'IMAGE' && current?.type === 'IMAGE' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setSelection(state => state.requestedId === item.media_id && !state.failed
      ? { shownId: item.media_id, requestedId: null, previousId: fade ? current.media_id : null, failed: false }
      : state)
  }

  function failMedia(id) {
    setSelection(state => state.requestedId === id ? { ...state, failed: true } : state)
  }

  const layers = [
    ...(previous ? [{ item: previous, mode: 'previous' }] : []),
    { item: current, mode: 'active' },
    ...(pending ? [{ item: pending, mode: 'pending' }] : []),
  ]

  return <article ref={cardRef} className={`dating-card${preview ? ' dating-card--preview' : ''}`} aria-label={'Hồ sơ Hẹn hò của ' + user.full_name}>
    <div ref={stage} className={'dating-card-photo' + (current?.type === 'VIDEO' ? ' dating-card-photo--video' : '')}>
      {layers.map(({ item, mode }) => <div key={item?.media_id ?? 'fallback'} inert={mode !== 'active'}
        onAnimationEnd={mode === 'active' && previous ? finishFade : undefined}
        className={`dating-card-media dating-card-media--${mode}${mode === 'active' && previous ? ' dating-card-media--entering' : ''}`}>
        <DatingMedia media={item} name={user.full_name} fallback={user.avatar_url}
          onReady={mode === 'pending' ? () => showMedia(item) : undefined}
          onUnavailable={mode === 'pending' ? () => failMedia(item.media_id) : undefined} />
      </div>)}
      {media.length > 1 && <>
        <div className="dating-photo-progress" aria-label="Ảnh hồ sơ">
          {media.map((item, position) => <button key={item.media_id} type="button"
            aria-label={'Xem ảnh ' + (position + 1)} aria-pressed={index === position}
            onClick={() => select(position)}><span /></button>)}
        </div>
        <button className="dating-photo-step dating-photo-step--previous" type="button" aria-label="Ảnh trước"
          disabled={navigationIndex === 0} onClick={() => select(navigationIndex - 1)}><Icon name="chevron" /></button>
        <button className="dating-photo-step dating-photo-step--next" type="button" aria-label="Ảnh tiếp theo"
          disabled={navigationIndex >= media.length - 1} onClick={() => select(navigationIndex + 1)}><Icon name="chevron" /></button>
        <span className="dating-photo-count" aria-live="polite">{index + 1} / {media.length}</span>
        <span role="status" className={pending || selection.failed ? 'dating-photo-status' : 'sr-only'}>
          {pending && (pending.type === 'VIDEO' ? 'Đang tải video…' : 'Đang tải ảnh…')}
          {selection.failed && 'Chưa tải được. Chọn lại để thử.'}
        </span>
      </>}
      <div className="dating-photo-caption">
        {incoming && <span className={'dating-tag' + (superLike ? ' dating-tag--super' : '')}>
          <Icon name={superLike ? 'spark' : 'heart'} />{superLike ? 'Thích nổi bật' : 'Đã thích bạn'}
        </span>}
        <h2>{user.full_name}{Number.isInteger(age) && <span>, {age}</span>}</h2>
        {Number.isFinite(profile.distance_km) && <p><MapPin size={15} aria-hidden="true" />
          {profile.distance_km === 0 ? 'Cùng khu vực với bạn' : `Cách bạn khoảng ${profile.distance_km} km`}
        </p>}
      </div>
    </div>
    {!preview && <div className="dating-swipe-actions" aria-label="Lựa chọn với hồ sơ này">
      {confirming && <p className="dating-swipe-status" role="status">Đang xác nhận lựa chọn…</p>}
      <button className="dating-action dating-action--skip" type="button" onClick={() => onSwipe('LEFT')} disabled={disabled}>
        <span className="dating-action-circle"><Icon name="close" size={28} /></span><span>Bỏ qua</span>
      </button>
      {!incoming && <button className="dating-action dating-action--super" type="button" onClick={() => onSwipe('SUPER')}
        disabled={disabled || !superLikeAvailable}>
        <span className="dating-action-circle"><Icon name="spark" size={23} /></span><span>Thích nổi bật</span>
      </button>}
      <button className="dating-action dating-action--like" type="button" onClick={() => onSwipe('RIGHT')} disabled={disabled}>
        <span className="dating-action-circle"><Icon name="heart" size={29} /></span><span>{incoming ? 'Thích lại' : 'Thích'}</span>
      </button>
    </div>}
    <div className="dating-card-info">
      <h3>Đôi điều về mình</h3>
      <p className="dating-bio">{bio || 'Chưa có lời giới thiệu.'}</p>
      {reasons.length > 0 && <ul className="dating-match-reasons" aria-label="Lý do gợi ý">
        {reasons.map(({ code, text }) => <li key={code}><Icon name={code === 'COMPATIBLE_GOALS' ? 'compass' : 'interests'} size={15} /><span>{text}</span></li>)}
      </ul>}
      {(goal || tags.length > 0) && <div className="dating-profile-details">
        {goal && <div><h4>Mục tiêu hẹn hò</h4><p>{goal}</p></div>}
        {tags.length > 0 && <div><h4>Sở thích</h4>
          <ul className="dating-profile-tags" aria-label="Sở thích">
            {tags.map(tag => <li key={tag.id}><span>{tag.label}</span></li>)}
          </ul>
        </div>}
      </div>}
      {profile.mutual_friends_count > 0 && <p className="dating-card-fact"><Icon name="people" size={17} />{profile.mutual_friends_count} bạn chung</p>}
      {!preview && <ReportButton targetType="DATING_PROFILE" targetId={profile.dating_profile_id} title="Báo cáo hồ sơ hẹn hò" />}
    </div>
  </article>
}
