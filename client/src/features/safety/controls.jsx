import { useEffect, useId, useRef } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import './safety.css'

export function Result({ state, children }) {
  if (state.loading) return <p className="case-state" role="status">Đang tải dữ liệu…</p>
  if (state.error) return <div className="case-state" role="alert"><p>{state.error.message}</p><button className="case-btn" onClick={state.retry}>Tải lại</button></div>
  if (Array.isArray(state.data) && !state.data.length) return <p className="case-state">Không có kết quả phù hợp.</p>
  return children
}

export function Pager({ meta, change }) {
  if (!meta) return null
  return <div className="case-pager"><span>{meta.total_items.toLocaleString('vi-VN')} kết quả</span>
    {meta.total_pages > 1 && <><button type="button" className="case-btn" aria-label="Trang trước" disabled={!meta.has_prev} onClick={() => change(meta.current_page - 1)}><ChevronLeft size={17} /></button>
      <span>Trang {meta.current_page} / {meta.total_pages}</span>
      <button type="button" className="case-btn" aria-label="Trang sau" disabled={!meta.has_next} onClick={() => change(meta.current_page + 1)}><ChevronRight size={17} /></button></>}
  </div>
}

export function Panel({ title, close, busy, children, side = false }) {
  const ref = useRef(null)
  const id = useId()
  useEffect(() => {
    const node = ref.current
    node.showModal()
    return () => node.close()
  }, [])
  return createPortal(<dialog aria-labelledby={id} ref={ref} className={'case-dialog' + (side ? ' case-side' : '')}
    onCancel={e => { e.preventDefault(); if (!busy) close() }}>
    <header><h2 id={id}>{title}</h2><button type="button" className="case-btn" aria-label="Đóng" onClick={close} disabled={busy}><X size={18} /></button></header>
    <div className="case-body">{children}</div>
  </dialog>, document.body)
}

export function SubmitError({ error }) {
  if (!error) return null
  return <p className="case-error" role="alert">{error.message} {!error.status && error.code !== 'RETRY_REQUIRED' && 'Hãy kiểm tra lại kết quả trước khi gửi tiếp.'}</p>
}

export function Reason({ label = 'Lý do', optional = false }) {
  return <label>{label}<textarea name="reason" required={!optional} maxLength={2000} rows={4}
    onInput={e => e.target.setCustomValidity(e.target.value && !e.target.value.trim() ? 'Hãy nhập nội dung.' : '')} /></label>
}
