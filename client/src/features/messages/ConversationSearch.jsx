import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import './conversation-search.css'

const empty = { items: [], next: null, pending: false, error: null }
const formatter = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' })
const invalidations = new Set(['access', 'resume', 'reset', 'edit', 'recall', 'group', 'left'])

export default function ConversationSearch({ id, service, realtime, viewerId, onClose, onLatest, renderMessage }) {
  const input = useRef(null), list = useRef(null), history = useRef(null), job = useRef(null)
  const lastSelected = useRef(null), label = useId(), inputId = useId()
  const [draft, setDraft] = useState(''), [query, setQuery] = useState('')
  const [formError, setFormError] = useState(''), [results, setResults] = useState(empty)
  const [context, setContext] = useState(null)

  function run(read, done, failed) {
    job.current?.abort()
    const controller = new AbortController()
    job.current = controller
    void read(controller.signal).then(value => {
      if (!controller.signal.aborted) done(value)
    }, error => {
      if (!controller.signal.aborted) failed(error)
    })
  }

  function readResults(term, cursor = null) {
    setResults(value => ({ ...(cursor ? value : empty), pending: true, error: null }))
    if (!cursor && list.current) list.current.scrollTop = 0
    run(signal => service.search(id, term, cursor, signal), page => {
      setResults(value => {
        const existing = new Set(value.items.map(row => row.message_id))
        return { ...empty, items: [...value.items, ...page.items.filter(row => !existing.has(row.message_id))], next: page.next }
      })
    }, error => {
      setResults(value => ({ ...value, pending: false, error }))
    })
  }

  function submit(event) {
    event.preventDefault()
    const term = draft.trim().normalize('NFC')
    if (!term || Array.from(term).length > 200) {
      setFormError('Nhập từ khóa từ 1 đến 200 ký tự.')
      input.current?.focus()
      return
    }
    lastSelected.current = null
    setFormError('')
    setQuery(term)
    readResults(term)
  }

  function openResult(target) {
    lastSelected.current = target
    setContext({ target, items: null, error: null })
    run(signal => service.context(id, target, signal),
      items => setContext({ target, items, error: null }),
      error => setContext({ target, items: null, error }))
  }

  function backToResults() {
    job.current?.abort()
    setContext(null)
    if (query && (results === empty || results.pending || context?.error?.status === 404)) readResults(query)
  }

  const revalidate = useEffectEvent(event => {
    if ((event.conversation_id && event.conversation_id !== id) || !invalidations.has(event.kind)) return
    if (context) {
      setResults(empty)
      openResult(context.target)
    } else if (query) readResults(query)
  })
  useEffect(() => realtime?.listen(event => revalidate(event)), [realtime])
  useEffect(() => {
    input.current?.focus()
    return () => job.current?.abort()
  }, [])
  useLayoutEffect(() => {
    if (!context) {
      if (!lastSelected.current) return
      const result = Array.from(list.current?.querySelectorAll('[data-search-result]') || [])
        .find(button => button.dataset.searchResult === lastSelected.current)
      const focusTarget = result || input.current
      focusTarget?.focus({ preventScroll: true })
      lastSelected.current = null
      return
    }
    if (!context.items) {
      history.current?.focus({ preventScroll: true })
      return
    }
    const target = history.current?.querySelector('[data-search-target]')
    target?.scrollIntoView({ block: 'center', inline: 'nearest' })
    target?.focus({ preventScroll: true })
  }, [context])

  const unavailable = [403, 404].includes(results.error?.status)
  return <section id="conversation-search" className="conversation-search" aria-labelledby={label} onKeyDown={event => {
    if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
      event.preventDefault()
      event.stopPropagation()
      if (context) backToResults()
      else onClose()
    }
  }}>
    <header className="conversation-search-heading">
      <h3 id={label}>Tìm trong hội thoại</h3>
      <button className="message-icon-button" type="button" aria-label="Đóng tìm kiếm" onClick={onClose}><Icon name="close" /></button>
    </header>
    <div className="conversation-search-results" hidden={Boolean(context)}>
      <form className="conversation-search-form" onSubmit={submit} noValidate>
        <label htmlFor={inputId} className="message-sr-only">Từ khóa tin nhắn</label>
        <div className="conversation-search-field"><Icon name="search" size={18} />
          <input id={inputId} ref={input} type="search" value={draft} placeholder="Nhập từ khóa" enterKeyHint="search"
            aria-invalid={Boolean(formError)} aria-describedby={formError ? inputId + '-error' : undefined}
            onChange={event => { setDraft(event.target.value); setFormError('') }} />
        </div>
        <Button type="submit">Tìm</Button>
      </form>
      {formError && <p className="conversation-search-status" id={inputId + '-error'} role="alert">{formError}</p>}
      <div ref={list} className="conversation-search-list">
        {!query && !formError && <p className="conversation-search-status">Tìm từ hoặc cụm từ trong lịch sử tin nhắn.</p>}
        {query && !results.pending && !results.error && <p className="conversation-search-status" role="status">
          {results.items.length ? <>{results.items.length}{results.next ? '+' : ''} kết quả cho <strong>“{query}”</strong></> : <>Không tìm thấy tin nhắn nào cho <strong>“{query}”</strong>.</>}
        </p>}
        {!unavailable && results.items.length > 0 && <ul className="conversation-search-matches">
          {results.items.map(row => <li key={row.message_id}>
            <button type="button" data-search-result={row.message_id} onClick={() => openResult(row.message_id)}>
              <span className="conversation-search-match-meta"><strong>{row.sender_id === viewerId ? 'Bạn' : row.sender_name || 'Thành viên'}</strong>
                <time dateTime={row.created_at}>{formatter.format(new Date(row.created_at))}</time></span>
              <span className="conversation-search-snippet">{row.snippet.before}<mark>{row.snippet.match}</mark>{row.snippet.after}</span>
            </button>
          </li>)}
        </ul>}
        {results.pending && <p className="conversation-search-status" role="status">Đang tìm tin nhắn…</p>}
        {results.error && <div className="conversation-search-status" role="alert">
          <p>{unavailable ? 'Hội thoại không khả dụng.' : 'Chưa tải được kết quả tìm kiếm.'}</p>
          {!unavailable && <Button variant="secondary" onClick={() => readResults(query, results.error.status === 400 ? null : results.next)}>Thử lại</Button>}
        </div>}
        {results.next && !results.error && <Button className="conversation-search-more" variant="secondary" disabled={results.pending}
          onClick={() => readResults(query, results.next)}>Tải thêm kết quả</Button>}
      </div>
    </div>
    {context && <>
      <div className="conversation-search-context-actions">
        <Button variant="secondary" onClick={backToResults}><Icon name="back" size={16} />Kết quả</Button>
        <Button variant="secondary" onClick={onLatest}>Về tin mới nhất</Button>
      </div>
      <div ref={history} className="thread-scroll conversation-search-context" tabIndex={-1} role="region" aria-label="Tin nhắn và ngữ cảnh">
        {context.items ? <ol className="thread-messages">{context.items.map(row => renderMessage(row, row.message_id === context.target))}</ol>
          : context.error ? <div className="conversation-search-status" role="alert">
            <p>{[403, 404].includes(context.error.status) ? 'Tin nhắn này không còn khả dụng.' : 'Chưa mở được tin nhắn.'}</p>
            {![403, 404].includes(context.error.status) && <Button variant="secondary" onClick={() => openResult(context.target)}>Thử lại</Button>}
          </div> : <p className="conversation-search-status" role="status">Đang mở tin nhắn…</p>}
      </div>
    </>}
  </section>
}
