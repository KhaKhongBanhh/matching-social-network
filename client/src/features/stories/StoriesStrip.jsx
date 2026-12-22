import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import Avatar from '../../components/ui/Avatar.jsx'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { useAuth } from '../auth/useAuth.js'
import StoryComposer from './StoryComposer.jsx'
import StoryCard from './StoryCard.jsx'
import StoryViewer from './StoryViewer.jsx'
import { createStoryService, groupActiveStories } from './storyService.js'
import './stories.css'

export default function StoriesStrip({ user }) {
  const { request } = useAuth()
  const service = useMemo(() => createStoryService(request), [request])
  const titleId = useId()
  const [groups, setGroups] = useState([])
  const [status, setStatus] = useState('loading')
  const [notice, setNotice] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const [compose, setCompose] = useState(false)
  const [activeStory, setActiveStory] = useState(null)
  const [canScroll, setCanScroll] = useState({ left: false, right: false })
  const load = useRef(null)
  const trigger = useRef(null)
  const addButton = useRef(null)
  const rail = useRef(null)
  const [playOrder, setPlayOrder] = useState([])
  const visibleGroups = groupActiveStories(groups, now)
  const activeGroup = visibleGroups.find(group => group.stories.some(story => story.story_id === activeStory))
  const available = new Set(visibleGroups.flatMap(group => group.stories.map(story => story.story_id)))
  const queue = playOrder.filter(id => available.has(id))
  const activeIndex = queue.indexOf(activeStory)
  const previousId = activeIndex > 0 ? queue[activeIndex - 1] : null
  const nextId = activeIndex >= 0 ? queue[activeIndex + 1] : null
  const queueRank = new Map(queue.map((id, index) => [id, index]))
  const viewerGroups = activeStory ? visibleGroups.flatMap(group => {
    const stories = group.stories.filter(story => queueRank.has(story.story_id))
    return stories.length ? [{ ...group, stories }] : []
  }).sort((a, b) => queueRank.get(a.stories[0].story_id) - queueRank.get(b.stories[0].story_id)) : []

  const refresh = useCallback(() => {
    load.current?.abort()
    const controller = new AbortController()
    load.current = controller
    service.feed(controller.signal).then(data => {
      if (controller.signal.aborted) return
      setGroups(data)
      setNow(Date.now())
      setStatus('ready')
    }).catch(() => {
      if (!controller.signal.aborted) setStatus('error')
    })
  }, [service])

  useEffect(() => {
    void refresh()
    function onVisibility() {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      load.current?.abort()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [refresh])

  useEffect(() => {
    let expires = Infinity
    for (const group of groups) {
      for (const story of group.stories) {
        const time = Date.parse(story.expires_at)
        if (time > now && time < expires) expires = time
      }
    }
    if (!Number.isFinite(expires)) return
    const timer = setTimeout(() => setNow(Date.now()), Math.max(1, expires - Date.now()))
    return () => clearTimeout(timer)
  }, [groups, now])

  useEffect(() => {
    const element = rail.current
    function measure() {
      const left = element.scrollLeft > 2
      const right = element.scrollWidth - element.clientWidth - element.scrollLeft > 2
      setCanScroll(current => current.left === left && current.right === right ? current : { left, right })
    }
    element.addEventListener('scroll', measure, { passive: true })
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    const frame = requestAnimationFrame(measure)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      element.removeEventListener('scroll', measure)
    }
  }, [visibleGroups.length])

  function openGroup(event, group) {
    trigger.current = event.currentTarget
    setPlayOrder(visibleGroups.flatMap(item => item.stories.map(story => story.story_id)))
    setActiveStory((group.stories.find(story => !story.is_viewed) || group.stories[0]).story_id)
  }

  function scrollRail(direction) {
    const element = rail.current
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    element.scrollBy({ left: direction * Math.max(120, element.clientWidth * .82), behavior: smooth ? 'smooth' : 'instant' })
  }

  function onViewed(storyId) {
    setGroups(current => current.map(group => ({
      ...group, stories: group.stories.map(story => story.story_id === storyId ? { ...story, is_viewed: true } : story),
    })))
  }

  function onCreated(story) {
    setCompose(false)
    setNotice('Đã đăng tin.')
    setNow(Date.now())
    setGroups(current => {
      const own = current.find(group => group.is_mine)
      return [
        { user, is_mine: true, stories: [...(own?.stories || []), { ...story, is_viewed: true }] },
        ...current.filter(group => !group.is_mine),
      ]
    })
    void refresh()
  }

  function onRemoved(storyId) {
    const index = activeGroup?.stories.findIndex(story => story.story_id === storyId)
    const adjacent = activeGroup?.stories[(index ?? -1) + 1] || activeGroup?.stories[(index ?? -1) - 1]
    setGroups(current => current.map(group => ({
      ...group, stories: group.stories.filter(story => story.story_id !== storyId),
    })))
    setActiveStory(adjacent?.story_id ?? null)
    if (!adjacent) {
      trigger.current = addButton.current
      requestAnimationFrame(() => addButton.current?.focus({ preventScroll: true }))
    }
    setNotice('Đã xóa tin.')
    void refresh()
  }

  return <section className="stories-strip" aria-labelledby={titleId}>
    <div className="stories-header">
      <h2 id={titleId}>Tin 24 giờ</h2>
      {(canScroll.left || canScroll.right) && <div className="stories-controls" aria-label="Cuộn danh sách tin" role="group">
        <Button variant="secondary" className="story-icon-button" disabled={!canScroll.left} aria-label="Cuộn tin sang trái"
          onClick={() => scrollRail(-1)}><Icon name="back" size={17} /></Button>
        <Button variant="secondary" className="story-icon-button" disabled={!canScroll.right} aria-label="Cuộn tin sang phải"
          onClick={() => scrollRail(1)}><Icon name="arrow" size={17} /></Button>
      </div>}
    </div>
    <ul ref={rail} className="stories-people" aria-label="Tin của bạn và bạn bè">
      <li><button ref={addButton} type="button" className="story-card story-create-card" onClick={() => { setNotice(''); setCompose(true) }}>
        <span className="story-create-portrait"><Avatar name={user.full_name} url={user.avatar_url} /></span>
        <span className="story-create-label"><span className="story-create-plus"><Icon name="plus" size={19} /></span>Tạo tin</span>
      </button></li>
      {visibleGroups.map(group => <li key={group.user.user_id}>
        <StoryCard group={group} service={service} onOpen={openGroup} />
      </li>)}
    </ul>
    {status === 'loading' && <p className="story-muted" role="status">Đang tải tin…</p>}
    {status === 'error' && <div className="story-feed-error" role="alert"><p>Chưa tải được danh sách tin.</p>
      <Button variant="secondary" onClick={() => { setStatus('loading'); void refresh() }}>Tải lại tin</Button></div>}
    {status === 'ready' && !visibleGroups.length && !notice && <p className="story-muted">Chưa có tin nào.</p>}
    {notice && <p className="story-notice" role="status">{notice}</p>}
    {compose && <StoryComposer service={service} triggerRef={addButton} onClose={() => setCompose(false)}
      onUncertain={refresh} onCreated={onCreated} />}
    {activeStory && <StoryViewer group={activeGroup} groups={viewerGroups} storyId={activeStory} service={service} triggerRef={trigger}
      previousId={previousId} nextId={nextId} onClose={() => setActiveStory(null)} onMove={setActiveStory}
      onViewed={onViewed} onRemoved={onRemoved} />}
  </section>
}
