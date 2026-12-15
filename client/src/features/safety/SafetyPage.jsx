import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { labels, stamp } from '../admin/config.js'
import { useResource, useSubmit } from './useResource.js'
import { Pager, Panel, Reason, Result, SubmitError } from './controls.jsx'

const tabs = [['reports/mine','Báo cáo của tôi'],['appeals/actions','Quyết định xử lý'],['appeals/mine','Khiếu nại của tôi']]

function Appeal({ item, close, done }) {
  const pending = useSubmit()
  return <Panel title="Gửi khiếu nại" close={close} busy={pending.busy}>
    <p>{labels[item.action]} · {item.reason}</p>
    <form className="case-form" onSubmit={e => {
      e.preventDefault()
      pending.submit('appeals', { actionId: item.action_id, reason: new FormData(e.currentTarget).get('reason').trim() }, done)
    }}>
      <Reason label="Vì sao bạn đề nghị xem xét lại?" />
      <small>Mỗi quyết định được khiếu nại một lần.</small>
      <SubmitError error={pending.error} />
      <button className="case-btn filled" disabled={pending.busy}>{pending.busy ? 'Đang gửi…' : 'Gửi khiếu nại'}</button>
    </form>
  </Panel>
}

export default function SafetyPage() {
  const [params, setParams] = useSearchParams()
  const current = tabs.find(([key]) => key === params.get('tab')) || tabs[0]
  const [item, select] = useState(null)
  const page = Number(params.get('page')) || 1
  const state = useResource(current[0], { page, limit: 10 })
  const actions = current === tabs[1]
  return <section className="case-page">
    <h1>Báo cáo và khiếu nại</h1>
    <div className="case-tabs">{tabs.map(([key,title]) => <button key={key} className={'case-btn' + (current[0] === key ? ' filled' : '')}
      aria-pressed={current[0] === key} onClick={() => setParams({ tab: key })}>{title}</button>)}</div>
    {actions && <p>Chọn một quyết định còn hiệu lực để đề nghị xem xét lại.</p>}
    <Result state={state}>{state.data?.map(r => <article key={r.appeal_id || r.report_id || r.action_id} className="case-entry">
      <h2>{labels[r.action] || r.category_name || 'Yêu cầu'} · {labels[r.content_type || r.target_type] || 'Khác'}</h2>
      <time>{stamp(r.created_at)} {r.status && ' · ' + labels[r.status]}</time>
      <p className="case-reason">{r.reason || r.description}</p>
      {r.expires_at && <p>Hết hạn lúc {stamp(r.expires_at)}</p>}
      {r.decision_reason && <p>Kết quả · {r.decision_reason}</p>}
      {actions && <button className="case-btn" onClick={() => select(r)}>Khiếu nại</button>}
    </article>)}</Result>
    <Pager meta={state.meta} change={n => setParams({ tab: current[0], page: n })} />
    {item && <Appeal item={item} close={() => select(null)} done={() => { select(null); setParams({ tab: 'appeals/mine' }) }} />}
  </section>
}
