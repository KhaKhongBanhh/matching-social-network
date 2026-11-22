import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Icon from '../../components/ui/Icon.jsx'
import { REACTIONS, reactionFor, reactionMenuPosition } from './reactions.js'
import { createReactionPress } from './reactionPress.js'
import './reactions.css'

export default function PostReactionButton({ reaction, disabled, onReact }) {
  const [open, setOpen] = useState(false)
  const group = useRef(null), main = useRef(null), trigger = useRef(null), menu = useRef(null), icon = useRef(null)
  const openTimer = useRef(null), closeTimer = useRef(null), focusOnOpen = useRef(false)
  const inFlight = useRef(false), alive = useRef(false)
  const id = useId()
  const selected = reactionFor(reaction)
  const expanded = open && !disabled
  const clearTimers = useCallback(() => {
    clearTimeout(openTimer.current)
    clearTimeout(closeTimer.current)
  }, [])
  const show = useCallback((focus = false) => {
    if (disabled) return
    clearTimers()
    focusOnOpen.current = focus
    setOpen(true)
    if (focus && menu.current) (menu.current.querySelector('[aria-checked="true"]') || menu.current.querySelector('button'))?.focus({ preventScroll: true })
  }, [disabled, clearTimers])
  const [hold] = useState(() => createReactionPress(() => setOpen(true)))
  const close = useCallback((restoreFocus = false) => {
    clearTimers()
    setOpen(false)
    if (restoreFocus) trigger.current?.focus({ preventScroll: true })
  }, [clearTimers])

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false; clearTimers() }
  }, [clearTimers])
  useEffect(() => {
    if (disabled) hold.cancel()
    return () => hold.dispose()
  }, [hold, disabled])
  useLayoutEffect(() => {
    if (!expanded) return
    const popup = menu.current
    const place = () => {
      const anchor = group.current?.getBoundingClientRect()
      if (!anchor) return
      const viewport = { width: document.documentElement.clientWidth, height: window.innerHeight }
      if (anchor.bottom < 0 || anchor.top > viewport.height) { close(); return }
      const position = reactionMenuPosition(anchor, { width: popup.offsetWidth, height: popup.offsetHeight }, viewport)
      popup.style.left = position.left + 'px'
      popup.style.top = position.top + 'px'
      popup.style.visibility = 'visible'
    }
    place()
    if (focusOnOpen.current) (popup.querySelector('[aria-checked="true"]') || popup.querySelector('button'))?.focus({ preventScroll: true })
    const outside = event => {
      if (!group.current?.contains(event.target) && !popup.contains(event.target)) close()
    }
    const outsideFocus = event => {
      if (!group.current?.contains(event.target) && !popup.contains(event.target)) close()
    }
    const escape = event => {
      if (event.key === 'Escape') { event.preventDefault(); close(group.current?.contains(document.activeElement) || popup.contains(document.activeElement)) }
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outsideFocus)
    document.addEventListener('keydown', escape)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('focusin', outsideFocus)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [expanded, close])

  const hover = event => {
    if (event.pointerType !== 'mouse' || !window.matchMedia('(hover: hover) and (pointer: fine)').matches || disabled) return
    clearTimeout(closeTimer.current)
    if (!expanded) openTimer.current = setTimeout(() => show(), 240)
  }
  const leave = () => {
    clearTimeout(openTimer.current)
    clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => {
      if (!menu.current?.contains(document.activeElement) && !group.current?.contains(document.activeElement)) close()
    }, 200)
  }
  const openWithKeyboard = event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); show(true) }
    if (event.key === 'Escape' && expanded) { event.preventDefault(); event.stopPropagation(); close(true) }
  }
  const menuKeys = event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); return }
    if (event.key === 'Tab') { close(true); return }
    const options = [...menu.current.querySelectorAll('[role="menuitemradio"]')]
    const current = options.indexOf(document.activeElement)
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
      : ['ArrowRight', 'ArrowDown'].includes(event.key) ? (current + 1) % options.length
        : ['ArrowLeft', 'ArrowUp'].includes(event.key) ? (current + options.length - 1) % options.length : null
    if (next !== null) { event.preventDefault(); options[next].focus() }
  }
  async function react(type, restoreFocus = false) {
    if (disabled || inFlight.current) return
    inFlight.current = true
    close()
    try {
      const result = await onReact(type)
      if (!alive.current) return
      if (result?.my_reaction && result.my_reaction !== reaction && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        icon.current?.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.2)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' })
      }
    } catch { /* The post store renders the error and the reconciliation action. */ }
    finally {
      inFlight.current = false
      if (restoreFocus) requestAnimationFrame(() => { if (alive.current) main.current?.focus({ preventScroll: true }) })
    }
  }

  return <div className="post-reaction-control" ref={group} onPointerEnter={hover} onPointerLeave={leave}>
    <button ref={main} type="button" className={'reaction-main' + (selected ? ' has-reaction' : '')}
      style={selected ? { '--reaction-color': selected.color } : undefined}
      aria-pressed={Boolean(selected)} aria-label={selected ? 'Gỡ cảm xúc ' + selected.label : 'Thích bài viết'}
      title={selected ? 'Bấm để gỡ ' + selected.label : 'Thích · Chạm giữ để chọn cảm xúc'} disabled={disabled}
      onKeyDown={openWithKeyboard}
      onPointerDown={event => { if (!disabled) { clearTimers(); focusOnOpen.current = false; hold.down(event) } }} onPointerMove={hold.move}
      onPointerUp={hold.up} onPointerCancel={hold.cancel}
      onContextMenu={event => { if (hold.opened()) event.preventDefault() }}
      onClick={() => { if (!hold.consumeClick()) void react(selected?.type || 'LIKE') }}>
      <span ref={icon} className="reaction-main-icon" aria-hidden="true">{selected ? selected.emoji : <Icon name="thumb" size={18} />}</span>
      <span className="reaction-main-label">{selected?.label || 'Thích'}</span>
    </button>
    <button ref={trigger} className="reaction-picker-toggle" type="button" aria-label="Chọn cảm xúc" title="Chọn cảm xúc"
      aria-haspopup="menu" aria-expanded={expanded} aria-controls={expanded ? id : undefined} disabled={disabled}
      onKeyDown={openWithKeyboard} onClick={() => expanded ? close(true) : show(true)}><Icon name="chevron" size={14} /></button>
    {expanded && createPortal(<div ref={menu} id={id} role="menu" aria-label="Cảm xúc cho bài viết" className="reaction-picker"
      onKeyDown={menuKeys} onPointerEnter={() => clearTimeout(closeTimer.current)} onPointerLeave={leave}>
      {REACTIONS.map(item => <button key={item.type} role="menuitemradio" aria-checked={reaction === item.type} aria-label={item.label}
        tabIndex={-1} type="button" className="reaction-choice" style={{ '--reaction-color': item.color }} onClick={() => void react(item.type, true)}>
        <span className="reaction-choice-emoji" aria-hidden="true">{item.emoji}</span><span>{item.label}</span>
        {reaction === item.type && <span className="reaction-choice-check" aria-hidden="true"><Icon name="check" size={9} /></span>}
      </button>)}
    </div>, document.body)}
  </div>
}
