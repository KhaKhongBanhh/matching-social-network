import { useEffect, useRef, useState } from 'react'
import Button from '../../components/ui/Button.jsx'
import DatingMedia from './DatingMedia.jsx'
import DatingProfileCard from './DatingProfileCard.jsx'
import DatingProfileFields from './DatingProfileFields.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { dating, uncertainWrite } from './datingService.js'

const photoTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_PHOTOS = 6
const genderChoices = [['ANY', 'Tất cả'], ['FEMALE', 'Nữ'], ['MALE', 'Nam'], ['OTHER', 'Khác']]

function PendingPhoto({ file, disabled, onRemove }) {
  const image = useRef(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    image.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  return <li>
    <div className="dating-photo-preview"><img ref={image} alt={file.name} /></div>
    <span className="dating-photo-main">Chưa lưu</span>
    <button type="button" disabled={disabled} aria-label={'Bỏ ảnh ' + file.name} onClick={onRemove}>Bỏ</button>
  </li>
}

export default function DatingProfileEditor({ profile, user, catalogResult, reloadCatalog, onChange, mode = 'profile' }) {
  const [preview, setPreview] = useState(false)
  const [bio, setBio] = useState(profile?.bio ?? '')
  const [bioGeminiConsent, setBioGeminiConsent] = useState(false)
  const [regionCode, setRegionCode] = useState(profile?.region_code ?? '')
  const [goalDraft, setGoalDraft] = useState()
  const [tagsDraft, setTagsDraft] = useState()
  const [regions, setRegions] = useState(null)
  const [regionsError, setRegionsError] = useState(false)
  const [regionRequest, setRegionRequest] = useState(0)
  const [files, setFiles] = useState([])
  const [preferences, setPreferences] = useState(profile?.preferences ?? {})
  const [confirm, setConfirm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [needsCheck, setNeedsCheck] = useState(false)
  const [notice, setNotice] = useState(null)
  const [error, setError] = useState(null)
  const inFlight = useRef(false)
  const savedGoal = profile?.dating_goal ?? ''
  const savedTags = profile?.interest_tags ?? []
  const goal = goalDraft ?? savedGoal
  const tags = tagsDraft ?? savedTags
  const changedGoal = goal !== savedGoal
  const changedTags = tags.length !== savedTags.length || tags.some((id, index) => id !== savedTags[index])
  const catalog = catalogResult?.value
  const offerBioGeminiConsent = !profile && catalog?.offerBioGeminiConsent
  const waitingForCatalog = !profile && !catalogResult
  useEffect(() => {
    const controller = new AbortController()
    dating.regions(controller.signal).then(items => {
      if (!controller.signal.aborted) setRegions(items)
    }, () => {
      if (!controller.signal.aborted) setRegionsError(true)
    })
    return () => controller.abort()
  }, [regionRequest])

  async function run(work, success, { mutation = true } = {}) {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await work()
      setNotice(success)
    } catch (failure) {
      setError(failure.message)
      if (mutation && uncertainWrite(failure) && failure.code !== 'RETRY_REQUIRED') setNeedsCheck(true)
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  const check = () => run(async () => {
    const latest = await dating.profile()
    if (latest?.media.some(item => !profile?.media.some(old => old.media_id === item.media_id))) setFiles([])
    onChange(latest)
    if (!latest?.region_code) setPreferences(previous => ({ ...previous, distance_filter_enabled: false }))
    setNeedsCheck(false)
  }, 'Đã kiểm tra hồ sơ trên máy chủ.', { mutation: false })

  const pickFiles = event => {
    const selected = Array.from(event.currentTarget.files)
    event.currentTarget.value = ''
    if (!selected.length) return
    if (selected.some(file => !photoTypes.includes(file.type) || file.size > 10 * 1024 * 1024 || file.size === 0)) {
      setError('Chọn ảnh JPG, PNG, WebP hoặc GIF, tối đa 10 MiB mỗi ảnh.')
      return
    }
    if ((profile?.media.length ?? 0) + files.length + selected.length > MAX_PHOTOS) {
      setError('Hồ sơ có thể có tối đa 6 ảnh hoặc video.')
      return
    }
    setError(null)
    setFiles([...files, ...selected])
  }

  const saveProfile = event => {
    event.preventDefault()
    if (waitingForCatalog) return
    void run(async () => {
      const latest = await dating.saveProfile({
        bio, active: profile ? undefined : true, files,
        regionCode: regionCode !== (profile?.region_code ?? '') ? regionCode : undefined,
        datingGoal: changedGoal ? goal : undefined,
        interestTags: changedTags ? tags : undefined,
        bioGeminiConsent: offerBioGeminiConsent ? bioGeminiConsent : undefined,
      })
      onChange(latest)
      setBio(latest.bio ?? '')
      setRegionCode(latest.region_code ?? '')
      setGoalDraft(undefined)
      setTagsDraft(undefined)
      if (!latest.region_code) setPreferences(previous => ({ ...previous, distance_filter_enabled: false }))
      setFiles([])
    }, profile ? 'Đã lưu hồ sơ Hẹn hò.' : 'Đã bật hồ sơ Hẹn hò. Bạn có thể vào Khám phá.')
  }

  const toggleVisibility = () => run(async () => {
    onChange(await dating.saveProfile({ active: !profile.is_active }))
  }, profile.is_active ? 'Đã tạm ẩn hồ sơ.' : 'Hồ sơ đã hiển thị trong Khám phá.')

  const savePreferences = event => {
    event.preventDefault()
    const current = { ...profile.preferences, ...preferences }
    const minAge = Number(current.min_age), maxAge = Number(current.max_age)
    const maxDistance = Number(current.max_distance_km ?? 100)
    const filterEnabled = Boolean(profile.region_code && current.distance_filter_enabled)
    if (!Number.isInteger(minAge) || !Number.isInteger(maxAge) || minAge < 18 || maxAge > 100 || minAge > maxAge) {
      setError('Chọn khoảng tuổi hợp lệ từ 18 đến 100.')
      return
    }
    if (filterEnabled && (!Number.isInteger(maxDistance) || maxDistance < 1 || maxDistance > 500)) {
      setError('Nhập bán kính từ 1 đến 500 km.')
      return
    }
    void run(async () => {
      const saved = await dating.savePreferences({
        min_age: minAge, max_age: maxAge, preferred_gender: current.preferred_gender,
        distance_filter_enabled: filterEnabled,
        ...(filterEnabled && { max_distance_km: maxDistance }),
      })
      setPreferences(saved)
      onChange({ ...profile, preferences: saved })
    }, 'Đã lưu bộ lọc Khám phá.')
  }

  const changePhoto = (id, remove) => run(async () => {
    if (remove) await dating.deleteMedia(id)
    else await dating.primaryMedia(id)
    try { onChange(await dating.profile()) }
    catch { setNeedsCheck(true); throw new Error('Thao tác đã lưu. Hãy kiểm tra để tải lại ảnh mới nhất.') }
    setConfirm(null)
  }, remove ? 'Đã xóa ảnh hoặc video.' : 'Đã đổi ảnh chính.')

  const disabled = busy || needsCheck
  const name = profile?.user.full_name ?? 'bạn'
  const editingProfile = mode !== 'filters'
  const previewProfile = { ...(profile ?? { user, media: [] }), bio, dating_goal: goal, interest_tags: tags }
  const distanceEnabled = Boolean(profile?.region_code && (preferences.distance_filter_enabled ?? profile.preferences.distance_filter_enabled))
  return <div className="dating-settings">
    {editingProfile && <section className="dating-panel">
      <div className="dating-editor-heading"><h2>{profile ? 'Hồ sơ Hẹn hò' : 'Tạo hồ sơ Hẹn hò'}</h2>
        <button type="button" className="dating-preview-toggle" aria-pressed={preview} onClick={() => setPreview(value => !value)} disabled={disabled}>
          <Icon name={preview ? 'compose' : 'eye'} size={16} />{preview ? 'Chỉnh sửa' : 'Xem trước'}
        </button>
      </div>
      <p className="dating-muted">{profile
        ? 'Ảnh và giới thiệu này dành cho những người tham gia Hẹn hò.'
        : 'Dành cho người từ 18 tuổi. Khi bật, hồ sơ này có thể xuất hiện trong gợi ý Hẹn hò.'}</p>
      {profile && !preview && <div className="dating-visibility">
        <span><span className={'dating-live-dot' + (!profile.is_active ? ' dating-live-dot--paused' : '')} />{profile.is_active ? 'Hồ sơ đang hiển thị' : 'Hồ sơ đang tạm ẩn'}</span>
        <Button variant="secondary" onClick={toggleVisibility} disabled={disabled}>{profile.is_active ? 'Tạm ẩn hồ sơ' : 'Hiện lại hồ sơ'}</Button>
      </div>}
      {preview ? <div className="dating-profile-preview">
        <p className="dating-muted">Bản xem trước hiển thị thông tin đang chỉnh sửa và ảnh đã lưu. Ảnh mới sẽ xuất hiện sau khi lưu.</p>
        <DatingProfileCard profile={previewProfile} catalog={catalog} preview />
      </div> : <form className="dating-form" onSubmit={saveProfile}>
        <div className="dating-photos-label"><span>Ảnh hồ sơ</span><small>{(profile?.media.length ?? 0) + files.length} / {MAX_PHOTOS} ảnh hoặc video</small></div>
        <ul className="dating-photo-grid">
          {profile?.media.map((media, index) => <li key={media.media_id}>
            <div className="dating-photo-preview"><DatingMedia media={media} name={name} /></div>
            {media.is_primary ? <span className="dating-photo-main">Ảnh chính</span> :
              <button type="button" disabled={disabled} aria-label={'Đặt ảnh ' + (index + 1) + ' làm ảnh chính'} onClick={() => changePhoto(media.media_id, false)}>Đặt ảnh chính</button>}
            {confirm === media.media_id ? <div className="dating-inline-actions">
              <button type="button" disabled={disabled} onClick={() => changePhoto(media.media_id, true)}>Xác nhận xóa</button>
              <button type="button" onClick={() => setConfirm(null)}>Hủy</button>
            </div> : <button type="button" disabled={disabled} aria-label={'Xóa ảnh ' + (index + 1)} onClick={() => setConfirm(media.media_id)}>Xóa</button>}
          </li>)}
          {files.map((file, index) => <PendingPhoto key={index} file={file} disabled={disabled}
            onRemove={() => setFiles(current => current.filter((_, position) => position !== index))} />)}
          {(profile?.media.length ?? 0) + files.length < MAX_PHOTOS && <li className="dating-photo-add">
            <label htmlFor="dating-photo"><Icon name="image" size={25} /><span>Thêm ảnh</span></label>
            <input id="dating-photo" type="file" accept={photoTypes.join(',')} multiple onChange={pickFiles} disabled={disabled} />
          </li>}
        </ul>
        <div className="dating-form-field">
          <label htmlFor="dating-bio">Giới thiệu</label>
          <textarea id="dating-bio" rows={3} maxLength={1000} value={bio} onChange={event => setBio(event.target.value)} disabled={disabled} placeholder="Một điều bạn muốn người khác biết về mình…" />
        </div>
        {offerBioGeminiConsent && <label className="dating-bio-consent">
          <input type="checkbox" checked={bioGeminiConsent} disabled={disabled}
            onChange={event => setBioGeminiConsent(event.target.checked)} />
          <span>Cho phép Gần sử dụng thông tin phần giới thiệu để cải thiện gợi ý</span>
        </label>}
        {catalog ? <DatingProfileFields catalog={catalog} goal={goal} tags={tags} onGoal={setGoalDraft} onTags={setTagsDraft} disabled={disabled} />
          : catalogResult?.error ? <div className="dating-draft-recovery">
            <p className="dating-error" role="alert">Chưa tải được danh mục mục tiêu và sở thích.</p>
            <Button variant="secondary" onClick={reloadCatalog}>Tải lại mục tiêu và sở thích</Button>
          </div> : <p className="dating-muted" role="status">Đang tải mục tiêu và sở thích…</p>}
        <div className="dating-form-field">
          <label htmlFor="dating-region">Tỉnh hoặc thành phố <span>(tùy chọn)</span></label>
          <select id="dating-region" value={regionCode} onChange={event => setRegionCode(event.target.value)}
            disabled={disabled || !regions} aria-describedby="dating-region-hint">
            <option value="">Chưa chọn khu vực</option>
            {!regions && regionCode && <option value={regionCode}>Đã lưu khu vực</option>}
            {regions?.map(region => <option key={region.code} value={region.code}>{region.name}</option>)}
          </select>
          <p id="dating-region-hint" className="dating-muted">Gần dùng điểm đại diện của khu vực để ước tính khoảng cách.</p>
          {regionsError && <Button variant="secondary" onClick={() => { setRegionsError(false); setRegionRequest(attempt => attempt + 1) }}>Tải lại danh sách khu vực</Button>}
        </div>
        <Button type="submit" disabled={disabled || waitingForCatalog || (profile && bio.trim() === (profile.bio ?? '') &&
          regionCode === (profile.region_code ?? '') && !files.length && !changedGoal && !changedTags)}>
          {profile ? 'Lưu hồ sơ' : 'Bật hồ sơ Hẹn hò'}
        </Button>
      </form>}
    </section>}
    {profile && !editingProfile && <section className="dating-panel dating-preferences-panel">
      <h2>Bạn muốn gặp ai?</h2>
      <p className="dating-muted">Dùng các lựa chọn này để điều chỉnh gợi ý trong Khám phá.</p>
      <form className="dating-form" onSubmit={savePreferences}>
        <div className="dating-age-fields">
          <label>Tuổi từ<input type="number" min="18" max="100" required value={preferences.min_age ?? profile.preferences.min_age}
            onChange={event => setPreferences({ ...profile.preferences, ...preferences, min_age: event.target.value })} disabled={disabled} /></label>
          <label>Đến tuổi<input type="number" min="18" max="100" required value={preferences.max_age ?? profile.preferences.max_age}
            onChange={event => setPreferences({ ...profile.preferences, ...preferences, max_age: event.target.value })} disabled={disabled} /></label>
        </div>
        <fieldset className="dating-gender-choices" disabled={disabled}>
          <legend>Giới tính muốn gặp</legend>
          <div>{genderChoices.map(([value, label]) => <label key={value}>
            <input type="radio" name="dating-gender" value={value}
              checked={value === (preferences.preferred_gender ?? profile.preferences.preferred_gender)}
              onChange={() => setPreferences(current => ({ ...current, preferred_gender: value }))} />
            <span>{label}</span>
          </label>)}</div>
        </fieldset>
        <label className="dating-distance-toggle">
          <input type="checkbox" checked={distanceEnabled} disabled={disabled || !profile.region_code}
            onChange={event => setPreferences({ ...preferences, distance_filter_enabled: event.target.checked })} />
          Chỉ gợi ý người trong bán kính
        </label>
        {!profile.region_code && <p className="dating-muted">Lưu khu vực trong hồ sơ để bật bộ lọc khoảng cách.</p>}
        {distanceEnabled && <label>Khoảng cách tối đa (km)
          <span className="dating-distance-value">{preferences.max_distance_km ?? profile.preferences.max_distance_km ?? 100} km</span>
          <input type="range" min="1" max="500" required disabled={disabled}
            value={preferences.max_distance_km ?? profile.preferences.max_distance_km ?? 100}
            onChange={event => setPreferences({ ...preferences, max_distance_km: event.target.value })} />
          <span className="dating-range-labels"><span>1 km</span><span>500 km</span></span>
        </label>}
        <Button type="submit" disabled={disabled}>Lưu bộ lọc</Button>
      </form>
    </section>}
    {busy && <p role="status">Đang cập nhật Hẹn hò…</p>}
    {error && <p className="dating-error" role="alert">{error}</p>}
    {needsCheck && <Button variant="secondary" disabled={busy} onClick={check}>Kiểm tra trạng thái hồ sơ</Button>}
    {notice && <p className="dating-notice" role="status">{notice}</p>}
  </div>
}
