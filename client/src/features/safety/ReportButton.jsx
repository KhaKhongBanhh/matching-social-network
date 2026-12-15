import { useState } from 'react'
import { Flag } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useResource, useSubmit } from './useResource.js'
import { Panel, Reason, Result, SubmitError } from './controls.jsx'

function Report({ targetType, targetId, close, title }) {
  const categories = useResource('report-categories')
  const pending = useSubmit()
  const [sent, finish] = useState(false)
  return <Panel title={title} close={close} busy={pending.busy}>
    {sent ? <><p role="status">Đã gửi báo cáo. Bạn có thể xem kết quả trong mục Báo cáo và khiếu nại.</p>
      <Link className="case-btn" to="/safety">Xem báo cáo</Link><button className="case-btn filled" onClick={close}>Đóng</button></>
      : <Result state={categories}><form className="case-form" onSubmit={e => {
        e.preventDefault()
        const values = new FormData(e.currentTarget)
        pending.submit('reports', { targetType, targetId, categoryId: values.get('category'),
          description: values.get('reason').trim() || undefined }, () => finish(true))
      }}>
        <label>Loại vi phạm<select name="category" required defaultValue=""><option value="" disabled>Chọn lý do báo cáo</option>
          {categories.data?.map(c => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}</select></label>
        <Reason label="Mô tả thêm (không bắt buộc)" optional />
        <SubmitError error={pending.error} />
        <button className="case-btn filled" disabled={pending.busy}>{pending.busy ? 'Đang gửi…' : 'Gửi báo cáo'}</button>
      </form></Result>}
  </Panel>
}

export default function ReportButton({ targetType, targetId, title, compact, before }) {
  const [show, toggle] = useState(false)
  return <><button type="button" className="case-trigger" title={title} aria-label={title}
    onClick={() => { before?.(); toggle(true) }}><Flag size={16} />{!compact && title}</button>
    {show && <Report targetType={targetType} targetId={targetId} title={title} close={() => toggle(false)} />}</>
}
