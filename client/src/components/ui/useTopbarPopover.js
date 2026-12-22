import { useEffect, useId, useRef, useState } from 'react'

export function useTopbarPopover(trigger) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const container = useRef(null)

  useEffect(() => {
    if (!open) return
    function dismissOutside(event) {
      if (!container.current?.contains(event.target)) setOpen(false)
    }
    function dismissOnEscape(event) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      setOpen(false)
      trigger.current?.focus()
    }
    document.addEventListener('pointerdown', dismissOutside)
    document.addEventListener('focusin', dismissOutside)
    document.addEventListener('keydown', dismissOnEscape)
    return () => {
      document.removeEventListener('pointerdown', dismissOutside)
      document.removeEventListener('focusin', dismissOutside)
      document.removeEventListener('keydown', dismissOnEscape)
    }
  }, [open, trigger])

  return { open, setOpen, panelId, container }
}
