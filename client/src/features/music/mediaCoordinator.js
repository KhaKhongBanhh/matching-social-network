// Keep ordinary media mutually exclusive. A muted story video and its music
// share a group. WebRTC streams are never paused by this coordinator.
export function coordinateMedia(playing, elements) {
  if (!playing.srcObject && [...elements].some(element => element.srcObject && !element.paused)) {
    playing.pause()
    return
  }
  const group = playing.dataset?.musicGroup
  for (const element of elements) {
    if (element === playing || element.srcObject || element.paused) continue
    if (!playing.srcObject && group && element.dataset?.musicGroup === group) continue
    element.pause()
  }
}

if (typeof document !== 'undefined') {
  const onPlay = event => {
    if (event.target instanceof HTMLMediaElement) coordinateMedia(event.target, document.querySelectorAll('audio, video'))
  }
  const onVisibility = () => {
    if (document.hidden) for (const element of document.querySelectorAll('audio, video')) if (!element.srcObject) element.pause()
  }
  document.addEventListener('play', onPlay, true)
  document.addEventListener('visibilitychange', onVisibility)
  if (import.meta.hot) import.meta.hot.dispose(() => {
    document.removeEventListener('play', onPlay, true)
    document.removeEventListener('visibilitychange', onVisibility)
  })
}
