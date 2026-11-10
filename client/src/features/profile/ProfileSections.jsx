import { useId } from 'react'
import { useSearchParams } from 'react-router-dom'

const sections = [
  { key: 'posts', label: 'Bài viết' },
  { key: 'about', label: 'Giới thiệu' },
  { key: 'photos', label: 'Ảnh' },
  { key: 'friends', label: 'Bạn bè' },
]

export function ProfileIntro({ bio, location, work, education, message }) {
  const fields = [['Nơi sống', location], ['Công việc', work], ['Học vấn', education]].filter(([, value]) => value)
  return <section className="my-profile-card profile-intro-card">
    <h2>Giới thiệu</h2>
    {bio && <p className="profile-bio">{bio}</p>}
    {fields.length > 0 && <dl className="profile-intro-fields">
      {fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>}
    {message && <p className="profile-intro-message">{message}</p>}
    {!bio && !fields.length && !message && <p className="profile-intro-message">Chưa có thông tin giới thiệu.</p>}
  </section>
}

export default function ProfileSections({ summary, posts, about, photos, friends, children }) {
  const [params, setParams] = useSearchParams()
  const active = sections.find(section => section.key === params.get('tab'))?.key ?? 'posts'
  const id = useId()

  function selectTab(key) {
    if (key === active) return
    const next = new URLSearchParams(params)
    if (key === 'posts') next.delete('tab')
    else next.set('tab', key)
    setParams(next, { replace: true })
  }

  function moveTab(event, index) {
    const next = { ArrowRight: (index + 1) % sections.length, ArrowLeft: (index + sections.length - 1) % sections.length, Home: 0, End: sections.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    selectTab(sections[next].key)
    event.currentTarget.parentElement.children[next].focus()
  }

  return <>
    <div className="profile-tabs" role="tablist" aria-label="Nội dung trang cá nhân">
      {sections.map(({ key, label }, index) => <button
        key={key}
        type="button"
        role="tab"
        id={`${id}-${key}-tab`}
        aria-controls={`${id}-${key}`}
        aria-selected={active === key}
        tabIndex={active === key ? 0 : -1}
        onClick={() => selectTab(key)}
        onKeyDown={event => moveTab(event, index)}
      >{label}</button>)}
    </div>
    {children}
    <div role="tabpanel" id={`${id}-posts`} aria-labelledby={`${id}-posts-tab`} hidden={active !== 'posts'} tabIndex={0}>
      <div className="profile-timeline">
        {summary}
        <div className="profile-timeline-posts">{posts}</div>
      </div>
    </div>
    <div role="tabpanel" id={`${id}-about`} aria-labelledby={`${id}-about-tab`} hidden={active !== 'about'} tabIndex={0}>
      <div className="profile-about">{about}</div>
    </div>
    <div role="tabpanel" id={`${id}-photos`} aria-labelledby={`${id}-photos-tab`} hidden={active !== 'photos'} tabIndex={0}>
      {active === 'photos' && photos}
    </div>
    <div role="tabpanel" id={`${id}-friends`} aria-labelledby={`${id}-friends-tab`} hidden={active !== 'friends'} tabIndex={0}>
      {active === 'friends' && friends}
    </div>
  </>
}
