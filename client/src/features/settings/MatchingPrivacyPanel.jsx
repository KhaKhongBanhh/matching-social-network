import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { createMatchingConsentService } from './matchingConsentService.js'
import { notifyMatchingInterestChange } from './matchingInterestChanges.js'

const purposes = [
  ['dating_personalization', 'Cá nhân hóa từ hoạt động Hẹn hò',
    'Dùng tương tác như lượt thích hồ sơ để điều chỉnh gợi ý Hẹn hò cho bạn.'],
  ['social_personalization', 'Cá nhân hóa từ chủ đề Bảng tin',
    'Dùng chủ đề từ bài viết công khai bạn đăng hoặc lưu để điều chỉnh gợi ý Hẹn hò.'],
  ['evaluation_training', 'Đóng góp dữ liệu để đánh giá và huấn luyện AI',
    'Cho phép Gần dùng dữ liệu hoạt động đủ điều kiện để đánh giá và huấn luyện mô hình gợi ý.'],
  ['dating_bio_gemini', 'Phân tích giới thiệu Hẹn hò bằng Google Gemini',
    'Rút quyền để Gần ngừng gửi phần giới thiệu Hẹn hò của bạn đến Gemini.'],
]

export default function MatchingPrivacyPanel({ request }) {
  const title = useId()
  const service = useMemo(() => createMatchingConsentService(request), [request])
  const operation = useRef(null)
  const [scopes, setScopes] = useState(null)
  const [expanded, setExpanded] = useState(false)
  const [busy, setBusy] = useState('read')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [needsRead, setNeedsRead] = useState(false)

  const run = useCallback((kind, label, update) => {
    if (operation.current) return
    const controller = new AbortController()
    operation.current = controller
    const response = update
      ? service.update(kind, update.granted, update.epoch, controller.signal)
      : service.read(controller.signal)
    void response.then(latest => {
      if (controller.signal.aborted) return
      setScopes(latest)
      setNeedsRead(false)
      if (update) setNotice((latest[kind].granted ? 'Đã cấp quyền “' : 'Đã rút quyền “') + label + '”.')
    }).catch(failure => {
      if (controller.signal.aborted) return
      setNeedsRead(true)
      setError(kind === 'read' ? 'Chưa tải được cấu hình quyền sử dụng dữ liệu AI.'
        : failure.status === 409 ? 'Quyền đã thay đổi ở phiên khác. Hãy đọc lại trước khi chỉnh tiếp.'
          : 'Chưa xác nhận được thay đổi. Hãy đọc lại các quyền để kiểm tra.')
    }).finally(() => {
      if (!controller.signal.aborted) {
        if (update && kind !== 'evaluation_training') notifyMatchingInterestChange()
        operation.current = null
        setBusy(null)
      }
    })
  }, [service])

  useEffect(() => {
    void run('read')
    return () => {
      operation.current?.abort()
      operation.current = null
    }
  }, [run])

  function start(kind, label, update) {
    if (operation.current) return
    setBusy(kind)
    setError('')
    setNotice('')
    void run(kind, label, update)
  }

  const availablePurposes = scopes ? purposes.filter(([key]) =>
    Object.hasOwn(scopes, key) && (key !== 'dating_bio_gemini' || scopes[key].granted)) : []
  let summary = 'Đang tải các quyền…'
  if (needsRead && busy !== 'read') summary = 'Chưa xác nhận được trạng thái quyền'
  else if (scopes && !needsRead) {
    const enabled = availablePurposes.filter(([key]) => scopes[key].granted).length
    summary = `Đã bật ${enabled} trong ${availablePurposes.length} quyền`
  }

  return <section id="matching-privacy" className="settings-card matching-privacy-panel" aria-labelledby={title}>
    <div className="settings-card-heading">
      <div>
        <h2 id={title}>
          <button type="button" className="matching-privacy-disclosure" aria-expanded={expanded}
            aria-controls={title + '-details'} onClick={() => setExpanded(open => !open)}>
            Quản lý quyền dữ liệu AI <Icon name="chevron" size={18} />
          </button>
        </h2>
        <p className="settings-muted matching-privacy-summary" role="status">{summary}</p>
      </div>
      <a href="#matching-interests">Xem sở thích gợi ý</a>
    </div>
    {error && <div className="matching-privacy-recovery">
      <p className="form-error" role="alert">{error}</p>
      <Button variant="secondary" disabled={Boolean(busy)} onClick={() => start('read')}>Tải lại trạng thái</Button>
    </div>}
    <div id={title + '-details'} hidden={!expanded}>
      <p className="settings-muted">Bạn có thể rút từng quyền bất cứ lúc nào. Khám phá cơ bản vẫn dùng được khi tắt các quyền này.</p>
      {scopes && !needsRead && <ul className="matching-privacy-list">
      {availablePurposes.map(([key, label, description]) => {
        const { granted, epoch } = scopes[key]
        return <li key={key} className="matching-privacy-row">
          <div>
            <strong id={title + key}>{label}</strong>
            <p className="settings-muted" id={title + key + '-description'}>{description}</p>
          </div>
          <div className="matching-privacy-action">
            <span role={busy === key ? 'status' : undefined}>{busy === key ? 'Đang lưu…' : granted ? 'Bật' : 'Tắt'}</span>
            <button type="button" role="switch" className="matching-privacy-switch"
              aria-labelledby={title + key} aria-describedby={title + key + '-description'}
              aria-checked={granted} aria-disabled={Boolean(busy)} onClick={() => {
                if (!busy) start(key, label, { granted: !granted, epoch })
              }}><span aria-hidden="true" /></button>
          </div>
        </li>
      })}
      </ul>}
    </div>
    {notice && <p className="auth-notice" role="status">{notice}</p>}
  </section>
}
