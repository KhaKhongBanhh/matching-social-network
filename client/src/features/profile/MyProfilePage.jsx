import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useAuth } from '../auth/useAuth.js'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { profileDrafts, profileService, profileMediaDrafts, profileDetailsDrafts } from './profileRuntime.js'
import { createProfileMediaStore } from './profileMediaStore.js'
import ProfileMediaPanel from './ProfileMediaPanel.jsx'
import { createProfileStore } from './profileStore.js'
import { GENDERS, websiteUrl } from './profileValidation.js'
import ProfileEditor from './ProfileEditor.jsx'
import ProfilePosts from './ProfilePosts.jsx'
import ProfileGallery from './ProfileGallery.jsx'
import ProfileFriends from './ProfileFriends.jsx'
import ProfileDetailsPanel from './ProfileDetailsPanel.jsx'
import ProfileSections, { ProfileIntro } from './ProfileSections.jsx'
import { createProfileDetailsService } from './profileDetailsService.js'
import { detailFieldErrors } from './profileDetailsValidation.js'
import './profile.css'

function ProfileWorkspace({ account, user, profile, updateUserMedia, reloadUser, updateProfile, reloadProfile }) {
  const [draft] = useState(() => profileDrafts.forUser(user))
  const [store] = useState(() => createProfileStore(profileService, draft))
  const values = useSyncExternalStore(draft.subscribe, draft.getSnapshot)
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const [mediaDraft] = useState(() => profileMediaDrafts.forUser(user.user_id))
  const mediaStore = useMemo(() => createProfileMediaStore({ updateUserMedia, reloadUser }, mediaDraft), [updateUserMedia, reloadUser, mediaDraft])
  const mediaValues = useSyncExternalStore(mediaDraft.subscribe, mediaDraft.getSnapshot)
  const mediaState = useSyncExternalStore(mediaStore.subscribe, mediaStore.getSnapshot)
  const [detailsDraft] = useState(() => profileDetailsDrafts.forUser(user.user_id, profile))
  const detailsStore = useMemo(() => createProfileStore(createProfileDetailsService({ updateProfile, reloadProfile }), detailsDraft, detailFieldErrors), [updateProfile, reloadProfile, detailsDraft])
  const detailsValues = useSyncExternalStore(detailsDraft.subscribe, detailsDraft.getSnapshot)
  const detailsState = useSyncExternalStore(detailsStore.subscribe, detailsStore.getSnapshot)
  const editButton = useRef(null)
  const wasEditing = useRef(false)
  useEffect(() => { store.start(); return () => store.dispose() }, [store])
  useEffect(() => { mediaStore.start(); return () => mediaStore.dispose() }, [mediaStore])
  useEffect(() => { detailsStore.start(); return () => detailsStore.dispose() }, [detailsStore])
  useEffect(() => { detailsDraft.observeProfile(profile) }, [detailsDraft, profile])
  useEffect(() => { draft.observeUser(user) }, [draft, user])
  useEffect(() => {
    if (wasEditing.current && !values.editing) editButton.current?.focus()
    wasEditing.current = values.editing
  }, [values.editing])
  const website = websiteUrl(user.website)
  return <section className="profile-page profile-shell">
    <div className="profile-hero">
      <ProfileMediaPanel user={user} username={account.username} draft={mediaDraft} values={mediaValues} store={mediaStore} state={mediaState}
        disabled={state.busy || values.editing || detailsValues.editing || detailsState.busy}
        actions={!values.editing && <Button ref={editButton} disabled={state.busy || mediaState.busy || detailsValues.editing || detailsState.busy}
          onClick={() => { store.clearError(); draft.begin(user) }}><Icon name="compose" size={17} />Chỉnh sửa hồ sơ</Button>}
      />
    </div>
    <ProfileSections
      summary={<ProfileIntro bio={user.bio} location={user.location} work={profile?.work} education={profile?.education} />}
      posts={<ProfilePosts userId={user.user_id} />}
      photos={<ProfileGallery userId={user.user_id} />}
      friends={<ProfileFriends userId={user.user_id} />}
      about={<>
        <section className="my-profile-card profile-basic-card">
          <h2>Thông tin cơ bản</h2>
          {user.bio && <p className="profile-bio">{user.bio}</p>}
          <dl className="profile-fields">
            <div><dt>Ngày sinh</dt><dd>{user.date_of_birth ? user.date_of_birth.split('-').reverse().join('/') : 'Chưa cung cấp'}</dd></div>
            <div><dt>Giới tính</dt><dd>{GENDERS[user.gender || ''] || 'Chưa cung cấp'}</dd></div>
            <div><dt>Nơi sống</dt><dd>{user.location || 'Chưa cung cấp'}</dd></div>
            <div><dt>Website</dt><dd>{website ? <a className="text-link" href={website} target="_blank" rel="noopener noreferrer">{user.website}</a> : user.website || 'Chưa cung cấp'}</dd></div>
          </dl>
        </section>
        <ProfileDetailsPanel profile={profile} draft={detailsDraft} values={detailsValues} store={detailsStore} state={detailsState} disabled={values.editing || state.busy || mediaState.busy} />
        <section className="my-profile-card profile-account-card">
          <h2>Thông tin tài khoản</h2>
          <dl className="profile-fields">
            <div><dt>Tên tài khoản</dt><dd>@{account.username}</dd></div>
            <div><dt>Email</dt><dd>{account.email}</dd></div>
            <div><dt>Xác thực email</dt><dd>{account.is_email_verified ? 'Đã xác thực' : 'Chưa xác thực'}</dd></div>
          </dl>
        </section>
      </>}
    >
      {state.notice && <p className="profile-feedback" role="status">{state.notice}</p>}
      {values.editing ? <div className="my-profile-card profile-editor-card">
        <ProfileEditor draft={draft} values={values} state={state} store={store} onCancel={() => { draft.cancel(user); store.clearError() }} />
      </div> : <>
        {values.needsCheck && <div className="profile-feedback is-error" role="alert"><p>Thao tác lưu trước đó chưa được xác nhận. Hãy kiểm tra thông tin mới nhất.</p><Button variant="secondary" disabled={state.busy} onClick={() => { void store.reload().catch(() => {}) }}>Kiểm tra thông tin</Button></div>}
        {state.error && <p className="profile-feedback is-error" role="alert">{state.error.message}</p>}
      </>}
    </ProfileSections>
  </section>
}

export default function MyProfilePage() {
  const { account, user, profile, updateUserMedia, reloadUser, updateProfile, reloadProfile } = useAuth()
  if (!user?.user_id) return <section><h1>Trang cá nhân</h1><p className="page-description">Tài khoản này chưa có hồ sơ người dùng để chỉnh sửa.</p></section>
  return <ProfileWorkspace key={user.user_id} account={account} user={user} profile={profile} updateUserMedia={updateUserMedia} reloadUser={reloadUser} updateProfile={updateProfile} reloadProfile={reloadProfile} />
}
