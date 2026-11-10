import { useContext, useEffect } from 'react'
import { MessageRealtimeContext } from '../messages/messageRealtimeContext.js'

export function usePostReactionUpdates(postId, receive, elementRef = null, enabled = true) {
  const realtime = useContext(MessageRealtimeContext)
  useEffect(() => {
    if (!enabled || !realtime?.watchPost) return
    let stop = null
    const watch = visible => {
      if (visible && !stop) stop = realtime.watchPost(postId, receive)
      else if (!visible && stop) { stop(); stop = null }
    }
    const element = elementRef?.current
    const observer = element && typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(entries => watch(entries.some(entry => entry.isIntersecting)), { rootMargin: '500px' }) : null
    if (observer) observer.observe(element)
    else watch(true)
    return () => { observer?.disconnect(); stop?.() }
  }, [realtime, postId, receive, elementRef, enabled])
}
