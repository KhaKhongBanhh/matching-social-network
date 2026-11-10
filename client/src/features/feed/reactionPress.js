// A hold opens the picker; scrolling, cancellation and a second finger never react.
export function createReactionPress(open, { schedule = setTimeout, cancel = clearTimeout, delay = 500 } = {}) {
  let pointer = null
  let timer = null
  let suppressClick = false
  let opened = false
  const stopTimer = () => { if (timer !== null) cancel(timer); timer = null }
  const reset = () => { stopTimer(); pointer = null; suppressClick = false; opened = false }
  return {
    down(event) {
      if (event.pointerType === 'mouse' || event.button !== 0) return
      if (event.isPrimary === false || pointer) { reset(); suppressClick = true; return }
      suppressClick = false; opened = false
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY }
      timer = schedule(() => { timer = null; suppressClick = true; opened = true; open() }, delay)
    },
    move(event) {
      if (pointer?.id === event.pointerId && Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 12) { stopTimer(); suppressClick = true }
    },
    up(event) { if (pointer?.id === event.pointerId) { stopTimer(); pointer = null } },
    cancel: reset,
    opened: () => opened,
    consumeClick() { const result = suppressClick; suppressClick = false; return result },
    dispose: reset,
  }
}
