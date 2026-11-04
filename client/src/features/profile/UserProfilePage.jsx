import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import Avatar from '../../components/ui/Avatar.jsx'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { validProfileId } from '../../services/userProfilePath.js'
import { useAuth } from '../auth/useAuth.js'
import { friendsMemory } from '../friends/friendsRuntime.js'
import { createFriendsService } from '../friends/friendsService.js'
import { RelationshipActions, RelationshipLabel, UnfriendDialog } from '../friends/RelationshipControls.jsx'
import StartDirectMessageButton from '../messages/StartDirectMessageButton.jsx'
import ProfileCover from './ProfileCover.jsx'
import ProfilePosts from './ProfilePosts.jsx'
import { GENDERS, websiteUrl } from './profileValidation.js'
import { createUserProfileService } from './userProfileService.js'
import { createUserProfileStore, visibleMember } from './userProfileStore.js'
import './profile.css'
import './member-profile.css'

const missing = 'Chưa cung cấp'
const dateLabel = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split('-').reverse().join('/') : missing

function MemberDetails({ member }) {
  const website = websiteUrl(member.website), extra = member.profile
  const fields = [
    ['Ngày sinh', dateLabel(member.date_of_birth)], ['Giới tính', Object.hasOwn(GENDERS, member.gender) ? GENDERS[member.gender] : missing],
    ['Nơi sống', member.location || missing], ['Website', website ? <a className="text-link" href={website} target="_blank" rel="noopener noreferrer">{member.website}</a> : member.website || missing],
    ['Học vấn', extra?.education || missing], ['Công việc', extra?.work || missing], ['Tình trạng mối quan hệ', extra?.relationship_status || missing],
  ]
  return <section className="my-profile-card member-details" aria-label="Thông tin thêm">
    <h2>Thông tin thêm</h2>
    <dl className="profile-fields">{fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <div className="profile-interests"><h3>Sở thích</h3>{extra?.interests?.length ? <ul>{extra.interests.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul> : <p className="member-muted">{missing}</p>}</div>
  </section>
}

function ProfileStatus({ status, error, onRetry }) {
  const loading = ['idle', 'loading'].includes(status), unavailable = status === 'unavailable'
  return <section className="profile-page member-page">
    <p className="eyebrow">HỒ SƠ THÀNH VIÊN</p>
    <div className="my-profile-card member-state" role={loading ? 'status' : 'alert'} aria-busy={loading}>
      {loading ? <span className="auth-spinner" aria-hidden="true" /> : <Icon name="person" size={30} />}
      <h1>{loading ? 'Đang tải hồ sơ…' : unavailable ? 'Không tìm thấy hồ sơ' : 'Chưa tải được hồ sơ'}</h1>
      {!loading && <><p>{unavailable ? 'Hồ sơ này hiện không khả dụng.' : error?.message || 'Vui lòng thử lại.'}</p><div className="member-state-actions"><Link className="button button--secondary" to="/friends">Về Bạn bè</Link>{onRetry && <Button variant="dark" onClick={onRetry}>Thử tải lại</Button>}</div></>}
    </div>
  </section>
}

function MemberWorkspace({ viewerId, targetId, request }) {
  const memory = useMemo(() => friendsMemory.forUser(viewerId), [viewerId])
  const store = useMemo(() => createUserProfileStore(createUserProfileService({ request }), createFriendsService({ request }, viewerId), memory, targetId), [request, viewerId, memory, targetId])
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot), unresolved = useSyncExternalStore(memory.subscribe, memory.getSnapshot)
  const [confirming, setConfirming] = useState(null), opener = useRef(null), heading = useRef(null), notice = useRef(null), wasConfirming = useRef(false)
  useEffect(() => { void store.start(); return () => store.dispose() }, [store])
  useEffect(() => {
    if (!confirming && wasConfirming.current) (opener.current?.isConnected ? opener.current : heading.current)?.focus()
    wasConfirming.current = Boolean(confirming)
  }, [confirming])
  useEffect(() => { if (state.status === 'ready' && state.notice) notice.current?.focus() }, [state.status, state.notice])
  const relation = Object.hasOwn(state.relations, targetId) ? state.relations[targetId] : state.profile?.relationship
  const busy = Boolean(state.busy), uncertain = Object.hasOwn(unresolved, targetId)
  const member = visibleMember(state.profile, relation, busy || uncertain)
  if (!member) return <ProfileStatus status={state.status === 'ready' ? 'unavailable' : state.status} error={state.error} onRetry={store.reload} />
  const name = member.full_name || 'Người dùng', actionError = Object.hasOwn(state.errors, targetId) ? state.errors[targetId] : null
  const act = action => { void store.act(action, relation).catch(() => {}) }
  const confirmAction = action => { void store.act(action, confirming.relationship).then(() => setConfirming(null)).catch(() => {}) }
  return <section className="profile-page member-page">
    <div className="member-intro"><div><p className="eyebrow">HỒ SƠ THÀNH VIÊN</p><Link className="text-link" to="/friends">Về Bạn bè</Link></div><Button variant="secondary" disabled={busy} onClick={store.reload}><Icon name="refresh" size={17} />Làm mới</Button></div>
    <div className="my-profile-card member-hero">
      {member.visibility.can_view_details && <div className="profile-cover"><ProfileCover url={member.cover_url} name={name} emptyLabel="Chưa cung cấp ảnh bìa" /></div>}
      <div className="member-heading"><Avatar url={member.avatar_url} name={name} /><div><h1 ref={heading} tabIndex={-1}>{name}</h1>{member.username && <p className="member-username">@{member.username}</p>}<p className="member-relationship"><RelationshipLabel status={relation?.status} /></p></div></div>
      <div className="member-actions"><RelationshipActions user={member} relation={relation} busy={busy} uncertain={uncertain} onAction={act}
        onUnfriend={event => { opener.current = event.currentTarget; setConfirming({ user: { user_id: targetId, full_name: name }, relationship: relation }) }} />
        <StartDirectMessageButton targetId={targetId} name={name} relationship={relation?.status} disabled={busy || uncertain || member.checkingAccess} />
        {busy && <span role="status" className="member-muted">Đang xử lý…</span>}</div>
      {state.notice && <p ref={notice} className="friend-notice" role="status" tabIndex={-1}><Icon name="check" size={17} />{state.notice}</p>}
      {actionError && <p className="friend-error" role="alert">{actionError.message}</p>}
      {(uncertain || actionError) && <div className="friend-error" role="alert"><p>{uncertain ? 'Thao tác chưa được xác nhận. Hãy kiểm tra trạng thái trước khi gửi tiếp.' : 'Bạn có thể kiểm tra lại trạng thái quan hệ.'}</p><Button variant="secondary" disabled={busy} onClick={() => act('check')}>Kiểm tra trạng thái</Button></div>}
      {member.visibility.can_view_bio && <section className="member-bio" aria-label="Giới thiệu"><h2>Giới thiệu</h2><p>{member.bio || missing}</p></section>}
    </div>
    {member.visibility.can_view_details ? <MemberDetails member={member} /> : <section className="my-profile-card member-limited"><Icon name="lock" size={24} /><div><h2>{member.checkingAccess ? 'Đang xác nhận quyền xem' : 'Thông tin hiển thị giới hạn'}</h2><p>{member.checkingAccess ? 'Chi tiết sẽ hiển thị theo trạng thái đã xác nhận.' : 'Thành viên này giới hạn người có thể xem thông tin chi tiết.'}</p></div></section>}
    {!member.checkingAccess && !busy && !uncertain && <ProfilePosts userId={targetId} />}
    {confirming && <UnfriendDialog target={confirming} relationship={relation} busy={busy} error={actionError} uncertain={uncertain}
      onCancel={() => setConfirming(null)} onConfirm={() => confirmAction('unfriend')} onCheck={() => confirmAction('check')} />}
  </section>
}

export default function UserProfilePage() {
  const { user, request } = useAuth(), { userId } = useParams()
  if (!user?.user_id || !validProfileId(userId)) return <ProfileStatus status="unavailable" />
  if (userId === user.user_id) return <Navigate to="/profile" replace />
  return <MemberWorkspace key={`${user.user_id}:${userId}`} viewerId={user.user_id} targetId={userId} request={request} />
}
