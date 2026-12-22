import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Avatar from '../../components/ui/Avatar.jsx'
import { validSearchQuery } from '../../services/searchPath.js'
import { userProfilePath } from '../../services/userProfilePath.js'
import { useAuth } from '../auth/useAuth.js'
import { createSearchService } from './searchService.js'
import './people-suggestions.css'

const delay = 300

export default function PeopleSearchInput({ value, onValueChange, enabled = true, disabled = false, leading, ...inputProps }) {
  const { user, status, request } = useAuth()
  const viewerId = user?.user_id
  const canSuggest = enabled && !disabled && status === 'authenticated' && Boolean(viewerId)
  const service = useMemo(() => createSearchService({ request }, viewerId), [request, viewerId])
  const navigate = useNavigate()
  const listId = useId(), activeOption = useRef(null)
  const [engaged, setEngaged] = useState(false), [composing, setComposing] = useState(false)
  const [active, setActive] = useState(-1), [result, setResult] = useState(null)
  const term = value.trim()
  const eligible = canSuggest && validSearchQuery(term) && Array.from(term).length >= 2
  const query = eligible && engaged && !composing ? term : ''
  const current = query && result?.query === query && result.service === service ? result : null
  const items = current?.items || []
  const option = items[active]

  useEffect(() => {
    if (!query) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setResult({ query, service, phase: 'loading' })
      try {
        const items = await service.suggestPeople(query, controller.signal)
        if (!controller.signal.aborted) setResult({ query, service, phase: 'ready', items })
      } catch {
        if (!controller.signal.aborted) setResult({ query, service, phase: 'error' })
      }
    }, delay)
    return () => { clearTimeout(timer); controller.abort() }
  }, [query, service])

  useLayoutEffect(() => {
    activeOption.current?.scrollIntoView({ block: 'nearest' })
  }, [option])

  function close() {
    setEngaged(false)
    setActive(-1)
    setResult(null)
  }

  function update(next) {
    setActive(-1)
    if (next.trim() !== term) setResult(null)
    setEngaged(true)
    onValueChange(next)
  }

  function choose(person) {
    const path = userProfilePath(person.user_id, viewerId)
    if (!path) return
    close()
    navigate(path)
  }

  function onKeyDown(event) {
    if (composing || event.nativeEvent.isComposing || event.keyCode === 229) return
    if (event.key === 'Escape' && query) {
      event.preventDefault()
      event.stopPropagation()
      close()
    } else if (event.key === 'Enter') {
      if (option) { event.preventDefault(); choose(option) }
      else close()
    } else if (eligible && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault()
      setEngaged(true)
      if (items.length) {
        setActive(index => {
          if (event.key === 'ArrowDown') return (index + 1) % items.length
          return index <= 0 ? items.length - 1 : index - 1
        })
      }
    }
  }

  const expanded = Boolean(current)
  return <div className="people-search-input">
    <div className={leading ? 'people-search-field with-leading' : 'people-search-field'}>
      {leading}
      <input {...inputProps} type="search" value={value} disabled={disabled} autoComplete="off" enterKeyHint="search"
        role={canSuggest ? 'combobox' : undefined} aria-autocomplete={canSuggest ? 'list' : undefined}
        aria-expanded={canSuggest ? expanded : undefined} aria-controls={expanded ? listId : undefined}
        aria-activedescendant={option ? listId + '-' + active : undefined}
        onFocus={() => setEngaged(true)} onBlur={close} onKeyDown={onKeyDown}
        onCompositionStart={() => { setComposing(true); setResult(null); setActive(-1) }}
        onCompositionEnd={event => { setComposing(false); update(event.currentTarget.value) }}
        onChange={event => update(event.target.value)} />
    </div>
    {current && <div className="people-search-popup">
      <p className={items.length ? 'sr-only' : 'people-search-status'} role="status">
        {current.phase === 'loading' ? 'Đang tìm người…' : current.phase === 'error'
          ? 'Chưa tải được gợi ý. Bấm Tìm kiếm để thử lại.'
          : items.length ? items.length + ' gợi ý người dùng' : 'Không tìm thấy người phù hợp.'}
      </p>
      <ul id={listId} className="people-search-options" role="listbox" aria-label="Gợi ý người dùng" aria-busy={current.phase === 'loading'}>
        {items.map((person, index) => <li id={listId + '-' + index} key={person.user_id} ref={index === active ? activeOption : null}
          role="option" aria-selected={index === active} onMouseDown={event => event.preventDefault()} onClick={() => choose(person)}>
          <Avatar url={person.avatar_url} name={person.full_name} />
          <span className="people-search-identity"><strong>{person.full_name}</strong>
            {person.username && <small>@{person.username}</small>}</span>
        </li>)}
      </ul>
    </div>}
  </div>
}
