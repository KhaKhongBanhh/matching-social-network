import { useEffect, useRef, useState } from 'react'
import Avatar from '../../components/ui/Avatar.jsx'
import Icon from '../../components/ui/Icon.jsx'

export default function StoryCard({ group, service, onOpen }) {
  const target = useRef(null)
  const preview = group.stories.findLast(story => story.media_type === 'IMAGE')
  const [cover, setCover] = useState(null)
  const name = group.user.full_name || 'Thành viên Gần'
  const previewId = preview?.story_id

  useEffect(() => {
    if (!previewId) return
    const element = target.current
    const controller = new AbortController()
    const { signal } = controller
    let url
    let observer
    const load = () => {
      service.preview(previewId, signal).then(blob => {
        if (signal.aborted || !blob.size || !blob.type.startsWith('image/')) return
        url = URL.createObjectURL(blob)
        setCover({ id: previewId, url })
      }).catch(() => {})
    }
    if (typeof IntersectionObserver === 'function') {
      observer = new IntersectionObserver(entries => {
        if (signal.aborted || !entries.some(entry => entry.isIntersecting)) return
        observer.disconnect()
        load()
      }, { rootMargin: '0px' })
      observer.observe(element)
    } else {
      load()
    }
    return () => {
      controller.abort()
      observer?.disconnect()
      if (url) URL.revokeObjectURL(url)
    }
  }, [previewId, service])

  const coverUrl = cover && cover.id === previewId ? cover.url : null
  return <button ref={target} type="button" className="story-card story-person" data-unseen={group.has_unviewed}
    aria-label={group.is_mine ? 'Xem tin của bạn' : `Xem tin của ${name}`}
    onClick={event => onOpen(event, group)}>
    {coverUrl ? <img className="story-card-cover" src={coverUrl} alt="" onError={() => setCover(null)} />
      : <span className="story-card-placeholder" aria-hidden="true"><Icon name={preview ? 'image' : 'video'} size={28} /></span>}
    <span className="story-ring"><Avatar name={name} url={group.user.avatar_url} /></span>
    <span className="story-card-label">
      <span className="story-person-name">{group.is_mine ? 'Tin của bạn' : name}</span>
      <span className="story-person-label">{!group.is_mine && group.has_unviewed ? 'Chưa xem' : `${group.stories.length} tin`}</span>
    </span>
  </button>
}
