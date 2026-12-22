import { useLayoutEffect } from 'react'
import './dialog-motion.css'

export function useAnimatedDialog({ dialog, closeButton, triggerRef, onClose }) {
  useLayoutEffect(() => {
    const node = dialog.current
    const { activeElement, body, documentElement } = document
    const origin = triggerRef?.current ?? activeElement
    const previousOverflow = body.style.overflow
    const previousGutter = documentElement.style.scrollbarGutter
    const needsGutter = window.innerWidth > documentElement.clientWidth &&
      window.getComputedStyle(documentElement).scrollbarGutter === 'auto'

    node.removeAttribute('data-closing')
    if (needsGutter) documentElement.style.scrollbarGutter = 'stable'
    body.style.overflow = 'hidden'
    node.showModal()
    closeButton.current?.focus({ preventScroll: true })
    return () => {
      if (node.open) node.close()
      body.style.overflow = previousOverflow
      if (needsGutter) documentElement.style.scrollbarGutter = previousGutter
      if (origin?.isConnected) origin.focus({ preventScroll: true })
    }
  }, [closeButton, dialog, triggerRef])

  function closeNow() {
    const node = dialog.current
    if (!node?.open) return
    node.close()
    onClose()
  }

  function dismiss() {
    const node = dialog.current
    if (!node?.open || node.hasAttribute('data-closing')) return
    node.setAttribute('data-closing', '')
    const transitions = (node.getAnimations?.({ subtree: true }) ?? []).filter(({ effect, transitionProperty }) =>
      transitionProperty && (effect?.target === node || effect?.target?.element === node))
    if (!transitions.length) {
      closeNow()
      return
    }
    const finish = () => {
      if (dialog.current === node && node.hasAttribute('data-closing')) closeNow()
    }
    void Promise.allSettled(transitions.map(transition => transition.finished)).then(finish)
  }

  function blockWhileClosing(event) {
    if (!event.currentTarget.hasAttribute('data-closing')) return
    event.preventDefault()
    event.stopPropagation()
  }

  return {
    dismiss,
    closeNow,
    modalEvents: {
      onCancel(event) { event.preventDefault(); dismiss() },
      onClick(event) { if (event.target === event.currentTarget) dismiss() },
      onClickCapture: blockWhileClosing,
      onKeyDownCapture: blockWhileClosing,
    },
  }
}
