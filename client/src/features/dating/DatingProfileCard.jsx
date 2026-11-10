import { useState } from 'react'
import { MapPin } from 'lucide-react'
import Icon from '../../components/ui/Icon.jsx'
import DatingMedia from './DatingMedia.jsx'

export default function DatingProfileCard({ profile, incoming = false, preview = false, disabled, superLikeAvailable, onSwipe }) {
  const [selectedId, setSelectedId] = useState(null)
  const { user, media, bio, age } = profile
  const selectedIndex = media.findIndex(item => item.media_id === selectedId)
  const index = selectedIndex < 0 ? 0 : selectedIndex
  const current = media[index]
  const superLike = incoming && profile.like_direction === 'SUPER'
  const select = next => setSelectedId(media[next]?.media_id ?? null)
  return <article className={`dating-card${preview ? ' dating-card--preview' : ''}`} aria-label={'Hồ sơ Hẹn hò của ' + user.full_name}>
    <div className={'dating-card-photo' + (current?.type === 'VIDEO' ? ' dating-card-photo--video' : '')}>
      <DatingMedia key={current?.media_id ?? 'fallback'} media={current} name={user.full_name} fallback={user.avatar_url} />
      {media.length > 1 && <>
        <div className="dating-photo-progress" aria-label="Ảnh hồ sơ">
          {media.map((item, position) => <button key={item.media_id} type="button"
            aria-label={'Xem ảnh ' + (position + 1)} aria-pressed={index === position}
            onClick={() => select(position)}><span /></button>)}
        </div>
        <button className="dating-photo-step dating-photo-step--previous" type="button" aria-label="Ảnh trước"
          disabled={index === 0} onClick={() => select(index - 1)}><Icon name="chevron" /></button>
        <button className="dating-photo-step dating-photo-step--next" type="button" aria-label="Ảnh tiếp theo"
          disabled={index >= media.length - 1} onClick={() => select(index + 1)}><Icon name="chevron" /></button>
        <span className="dating-photo-count" aria-live="polite">{index + 1} / {media.length}</span>
      </>}
      <div className="dating-photo-caption">
        {incoming && <span className={'dating-tag' + (superLike ? ' dating-tag--super' : '')}>
          <Icon name={superLike ? 'spark' : 'heart'} />{superLike ? 'Thích nổi bật' : 'Đã thích bạn'}
        </span>}
        <h2>{user.full_name}<span>, {age}</span></h2>
        {Number.isFinite(profile.distance_km) && <p><MapPin size={15} aria-hidden="true" />
          {profile.distance_km === 0 ? 'Cùng khu vực với bạn' : `Cách bạn khoảng ${profile.distance_km} km`}
        </p>}
      </div>
    </div>
    {!preview && <div className="dating-swipe-actions" aria-label="Lựa chọn với hồ sơ này">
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
      <h3>Đôi điều về {user.full_name}</h3>
      <p className="dating-bio">{bio || 'Chưa có lời giới thiệu.'}</p>
      {profile.mutual_friends_count > 0 && <p className="dating-card-fact"><Icon name="people" size={17} />{profile.mutual_friends_count} bạn chung</p>}
    </div>
  </article>
}
