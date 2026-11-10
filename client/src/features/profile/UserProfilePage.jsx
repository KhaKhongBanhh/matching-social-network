import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { validProfileId } from '../../services/userProfilePath.js'
import { useAuth } from '../auth/useAuth.js'
import { friendsMemory } from '../friends/friendsRuntime.js'
import { createFriendsService } from '../friends/friendsService.js'
import { BlockDialog, RelationshipActions, RelationshipLabel, UnfriendDialog } from '../friends/RelationshipControls.jsx'
import StartDirectMessageButton from '../messages/StartDirectMessageButton.jsx'
import ProfilePhoto from './ProfilePhoto.jsx'
import ProfilePosts from './ProfilePosts.jsx'
import ProfileGallery from './ProfileGallery.jsx'
import ProfileFriends from './ProfileFriends.jsx'
import ProfileMenu from './ProfileMenu.jsx'
import ProfileSections, { ProfileIntro } from './ProfileSections.jsx'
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
  return <section className="my-profile-card member-details" aria-label="Thông tin cơ bản">
    <h2>Thông tin cơ bản</h2>
    {member.visibility.can_view_bio && member.bio && <p className="profile-bio">{member.bio}</p>}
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
  const navigate = useNavigate()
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
  function confirmBlock(action) {
    const name = confirming.user.full_name
    void store.act(action, confirming.relationship).then(result => {
      setConfirming(null)
      if (result.status === 'BLOCKED') navigate('/friends', { replace: true, state: { friendNotice: `Đã chặn ${name}.` } })
    }).catch(() => {})
  }
  const { can_view_bio: canViewBio, can_view_details: canViewDetails } = member.visibility
  const bio = canViewBio ? member.bio : null
  const details = canViewDetails ? member.profile : null
  const visibilityMessage = canViewDetails ? null : member.checkingAccess
    ? 'Đang xác nhận quyền xem hồ sơ.'
    : 'Thành viên này giới hạn người có thể xem thông tin chi tiết.'
  const canLoadProfileTabs = !member.checkingAccess && !busy && !uncertain
  return <section className="profile-page profile-shell member-page">
    <div className="member-intro">
      <Link className="text-link" to="/friends"><Icon name="back" size={16} />Về Bạn bè</Link>
      <Button variant="secondary" disabled={busy} onClick={store.reload}><Icon name="refresh" size={16} />Làm mới</Button>
    </div>
    <header className="profile-hero">
      {canViewDetails ? <div className="profile-cover"><ProfilePhoto kind="cover" url={member.cover_url} name={name} emptyLabel="Chưa cung cấp ảnh bìa" /></div>
        : <div className="profile-cover profile-cover--limited" aria-hidden="true" />}
      <div className="profile-identity">
        <ProfilePhoto kind="avatar" url={member.avatar_url} name={name} />
        <div className="profile-name">
          <h1 ref={heading} tabIndex={-1}>{name}</h1>
          {member.username && <p>@{member.username}</p>}
          <p className="member-relationship"><RelationshipLabel status={relation?.status} /></p>
        </div>
        <div className="profile-hero-actions">
          <RelationshipActions user={member} relation={relation} busy={busy} uncertain={uncertain} onAction={act}
            onUnfriend={event => { opener.current = event.currentTarget; setConfirming({ user: { user_id: targetId, full_name: name }, relationship: relation }) }} />
          <StartDirectMessageButton targetId={targetId} name={name} relationship={relation?.status} disabled={busy || uncertain || member.checkingAccess} />
          <ProfileMenu userId={targetId} name={name} disabled={busy || uncertain || member.checkingAccess}
            onBlock={button => { opener.current = button; setConfirming({ action: 'block', user: { user_id: targetId, full_name: name }, relationship: relation }) }} />
          {busy && <span role="status" className="member-muted">Đang xử lý…</span>}
        </div>
      </div>
    </header>
    <ProfileSections
      summary={<ProfileIntro bio={bio} location={canViewDetails ? member.location : null} work={details?.work} education={details?.education} message={visibilityMessage} />}
      posts={canLoadProfileTabs ? <ProfilePosts userId={targetId} /> : <p className="feed-empty" role="status">Đang xác nhận quyền xem bài viết…</p>}
      photos={canLoadProfileTabs ? <ProfileGallery userId={targetId} /> : <p className="feed-empty" role="status">Đang xác nhận quyền xem ảnh…</p>}
      friends={canLoadProfileTabs ? <ProfileFriends userId={targetId} /> : <p className="feed-empty" role="status">Đang xác nhận quyền xem danh sách bạn bè…</p>}
      about={canViewDetails ? <MemberDetails member={member} /> : <ProfileIntro bio={bio} message={visibilityMessage} />}
    >
      {state.notice && <p ref={notice} className="friend-notice" role="status" tabIndex={-1}><Icon name="check" size={17} />{state.notice}</p>}
      {actionError && <p className="friend-error" role="alert">{actionError.message}</p>}
      {(uncertain || actionError) && <div className="friend-error" role="alert"><p>{uncertain ? 'Thao tác chưa được xác nhận. Hãy kiểm tra trạng thái trước khi gửi tiếp.' : 'Bạn có thể kiểm tra lại trạng thái quan hệ.'}</p><Button variant="secondary" disabled={busy} onClick={() => act('check')}>Kiểm tra trạng thái</Button></div>}
    </ProfileSections>
    {confirming && (confirming.action === 'block'
      ? <BlockDialog action="block" target={confirming} relationship={relation} busy={busy} error={actionError} uncertain={uncertain}
        onCancel={() => setConfirming(null)} onConfirm={() => confirmBlock('block')} onCheck={() => confirmBlock('check')} />
      : <UnfriendDialog target={confirming} relationship={relation} busy={busy} error={actionError} uncertain={uncertain}
        onCancel={() => setConfirming(null)} onConfirm={() => confirmAction('unfriend')} onCheck={() => confirmAction('check')} />)}
  </section>
}

export default function UserProfilePage() {
  const { user, request } = useAuth(), { userId } = useParams()
  if (!user?.user_id || !validProfileId(userId)) return <ProfileStatus status="unavailable" />
  if (userId === user.user_id) return <Navigate to="/profile" replace />
  return <MemberWorkspace key={`${user.user_id}:${userId}`} viewerId={user.user_id} targetId={userId} request={request} />
}
