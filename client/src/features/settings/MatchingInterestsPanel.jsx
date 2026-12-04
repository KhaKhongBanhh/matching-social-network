import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import { createMatchingInterestsService } from './matchingInterestsService.js'
import { listenForMatchingInterestChanges, notifyMatchingInterestChange } from './matchingInterestChanges.js'

const sources = [
  { id: 'dating', name: 'Hẹn hò', basis: 'Từ những hồ sơ bạn đã thích.' },
  { id: 'social', name: 'Bảng tin', basis: 'Từ hashtag công khai bạn đăng và bài công khai bạn lưu.' },
]

function topicRows(profile, source, labels) {
  const rows = new Map(profile.learned[source].map(row => [row.topic_id, row]))
  for (const control of profile.controls) {
    if (control.source === source && control.state !== 'normal' && !rows.has(control.topic_id)) {
      rows.set(control.topic_id, control)
    }
  }
  return Array.from(rows.values(), row => ({ ...row, label: labels.get(row.topic_id) }))
    .filter(row => row.label)
    .sort((a, b) => a.label.localeCompare(b.label, 'vi'))
}

const states = {
  normal: 'Đã khôi phục ưu tiên',
  reduced: 'Đã giảm ưu tiên',
  suppressed: 'Đã xóa và ngăn suy luận lại',
}

function LearnedTopics({ source, rows, busy, update }) {
  return <section className="matching-interest-source" aria-labelledby={`matching-interests-${source.id}`}>
    <h3 id={`matching-interests-${source.id}`}>Từ {source.name}</h3>
    <p className="settings-muted">{source.basis}</p>
    {rows.length === 0 ? <p className="matching-interest-empty">Chưa có chủ đề được nhận biết từ nguồn này.</p>
      : <ul className="matching-interest-list">
        {rows.map(row => {
          const blocked = row.state === 'suppressed'
          const reduced = row.state === 'reduced'
          const reset = blocked || reduced
          const action = blocked ? 'Bật suy luận lại' : reduced ? 'Khôi phục ưu tiên' : 'Giảm ưu tiên'
          return <li key={row.topic_id} className="matching-interest-row">
            <div>
              <strong>{row.label}</strong>
              <span>{blocked ? 'Đã xóa · Đang chặn suy luận'
                : reduced ? 'Đã giảm ưu tiên'
                  : row.affinity_ready ? 'Đủ căn cứ để dùng cho gợi ý' : 'Chưa đủ căn cứ để dùng cho gợi ý'}</span>
            </div>
            <div className="matching-interest-actions">
              <Button variant="secondary" aria-disabled={busy} aria-label={action + ' ' + row.label}
                data-matching-topic={source.id + '-' + row.topic_id}
                onClick={() => { if (!busy) update(source, row, reset ? 'normal' : 'reduced') }}>{action}</Button>
              {!blocked && <Button variant="secondary" aria-disabled={busy} aria-label={'Xóa chủ đề ' + row.label}
                onClick={() => { if (!busy) update(source, row, 'suppressed') }}>Xóa chủ đề</Button>}
            </div>
          </li>
        })}
      </ul>}
  </section>
}

export default function MatchingInterestsPanel({ request }) {
  const service = useMemo(() => createMatchingInterestsService(request), [request])
  const task = useRef(null)
  const heading = useRef(null)
  const focusAfterWrite = useRef(null)
  const [catalog, setCatalog] = useState(null)
  const [profileResult, setProfileResult] = useState(null)
  const [busy, setBusy] = useState('read')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const profile = profileResult?.service === service ? profileResult.data : null

  const read = useCallback(() => {
    if (task.current?.kind === 'write') {
      task.current.refresh = true
      setProfileResult(null)
      return
    }
    task.current?.controller.abort()
    const controller = new AbortController()
    task.current = { controller, kind: 'read' }
    setProfileResult(null)
    setError('')
    setBusy('read')
    void Promise.all([service.read(controller.signal), service.catalog(controller.signal)]).then(([next, taxonomy]) => {
      if (controller.signal.aborted) return
      setCatalog(taxonomy)
      setProfileResult({ service, data: next })
    }).catch(() => {
      if (!controller.signal.aborted) setError('Chưa tải được sở thích gợi ý. Hãy thử tải lại.')
    }).finally(() => {
      if (controller.signal.aborted) return
      task.current = null
      setBusy(null)
    })
  }, [service])

  useEffect(() => {
    const start = window.setTimeout(read, 0)
    const stop = listenForMatchingInterestChanges(read)
    const resume = () => { if (!document.hidden) read() }
    window.addEventListener('focus', resume)
    return () => {
      window.clearTimeout(start)
      stop()
      window.removeEventListener('focus', resume)
      task.current?.controller.abort()
      task.current = null
    }
  }, [read])

  useEffect(() => {
    if (!profile || !focusAfterWrite.current) return
    const key = focusAfterWrite.current
    focusAfterWrite.current = null
    if (document.activeElement !== document.body) return
    const topicButton = heading.current?.closest('section')?.querySelector(`[data-matching-topic="${key}"]`)
    const focusTarget = topicButton ?? heading.current
    focusTarget?.focus({ preventScroll: true })
  }, [profile])

  async function update(source, row, state) {
    if (task.current) return
    const controller = new AbortController()
    const write = { controller, kind: 'write', refresh: false }
    task.current = write
    setBusy('write')
    setError('')
    setNotice('')
    try {
      const next = await service.update(source.id, row.topic_id, state, controller.signal)
      if (controller.signal.aborted) return
      focusAfterWrite.current = source.id + '-' + row.topic_id
      if (!write.refresh) setProfileResult({ service, data: next })
      setNotice(row.state === 'suppressed'
        ? `Gần có thể nhận biết lại “${row.label}” từ hoạt động mới trong ${source.name}.`
        : `${states[state]} “${row.label}” trong ${source.name}.`)
      notifyMatchingInterestChange({ local: false })
    } catch {
      if (controller.signal.aborted) return
      setProfileResult(null)
      setError('Chưa xác nhận được thay đổi. Hãy tải lại trước khi chỉnh tiếp.')
      notifyMatchingInterestChange({ local: false })
    } finally {
      if (!controller.signal.aborted) {
        task.current = null
        setBusy(null)
        if (write.refresh) read()
      }
    }
  }

  const declared = profile?.declared.flatMap(id => catalog?.tagsById.has(id) ? [catalog.tagsById.get(id)] : []) ?? []
  return <section id="matching-interests" className="settings-card matching-interests-panel" aria-labelledby="matching-interests-title">
    <div className="settings-card-heading">
      <h2 ref={heading} tabIndex={-1} id="matching-interests-title">Sở thích gợi ý</h2>
      <a href="#matching-privacy">Quản lý quyền dữ liệu AI</a>
    </div>
    <p className="settings-muted">Chỉ bạn xem được các chủ đề Gần nhận biết từ hoạt động của bạn. Xóa một chủ đề sẽ ngăn Gần suy luận lại từ nguồn đó cho đến khi bạn bật lại.</p>
    {busy === 'read' && <p role="status" className="settings-muted">Đang tải sở thích…</p>}
    {busy === 'write' && <p role="status" className="settings-muted">Đang lưu lựa chọn…</p>}
    {notice && <p className="auth-notice" role="status">{notice}</p>}
    {error && <div className="matching-privacy-recovery">
      <p className="form-error" role="alert">{error}</p>
      <Button variant="secondary" onClick={read} disabled={Boolean(busy)}>Tải lại sở thích</Button>
    </div>}
    {profile && catalog && <>
      <section className="matching-interest-source" aria-labelledby="matching-interests-declared">
        <div className="settings-card-heading">
          <h3 id="matching-interests-declared">Bạn đã khai</h3>
          <Link to="/dating?tab=profile">Mở hồ sơ Hẹn hò</Link>
        </div>
        {declared.length > 0
          ? <ul className="matching-interest-declared">{declared.map(label => <li key={label}>{label}</li>)}</ul>
          : <p className="matching-interest-empty">Bạn chưa thêm sở thích vào hồ sơ Hẹn hò.</p>}
      </section>
      {sources.map(source => <LearnedTopics key={source.id} source={source}
        rows={topicRows(profile, source.id, catalog.tagsById)} busy={Boolean(busy)} update={update} />)}
    </>}
  </section>
}
