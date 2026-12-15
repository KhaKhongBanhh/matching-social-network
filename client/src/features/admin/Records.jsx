import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronRight, Filter, Search } from 'lucide-react'
import { useResource } from '../safety/useResource.js'
import { Pager, Result } from '../safety/controls.jsx'
import { labels, sections, stamp } from './config.js'

export function Badge({ value }) {
  return value && <span className={'gan-admin-badge s-' + value}>{labels[value] || value}</span>
}

function cells(type, r) {
  if (type === 'reports') return [r.category_name || 'Khác', labels[r.content_type] || r.content_type, r.description]
  if (type === 'appeals') return [labels[r.action] || 'Khiếu nại', labels[r.target_type], r.reason]
  if (type === 'audit-logs') return [labels[r.action] || r.action, labels[r.target_type], r.actor_account_id]
  if (type === 'users') return [r.full_name || r.username, '@' + r.username, r.is_email_verified ? 'Đã xác thực' : 'Chưa xác thực']
  return [r.full_name, '@' + r.username, r.preview || (r.post_id ? 'Tệp đính kèm' : 'Chưa có giới thiệu')]
}

export function Rows({ section, data, open }) {
  const cases = ['reports','appeals'].includes(section)
  const audit = section === 'audit-logs'
  if (!data?.length) return null
  return <table className="gan-admin-table"><thead><tr>
    <th>{cases ? 'Phân loại' : audit ? 'Thao tác' : 'Họ tên'}</th><th>{cases || audit ? 'Đối tượng' : 'Tài khoản'}</th>
    <th>{audit ? 'Mã quản trị viên' : section === 'users' ? 'Email' : 'Nội dung'}</th>
    <th>Thời gian</th>{!audit && <th>Trạng thái</th>}<th aria-label="Mở chi tiết" /></tr></thead>
    <tbody>{data.map(r => {
      const [title, kind, detail] = cells(section, r)
      return <tr key={r[sections[section][2]]} onClick={() => open(section, r)}>
        <td><button type="button" aria-label={'Xem chi tiết ' + title}>{title || 'Chưa đặt tên'}</button></td>
        <td>{kind || '—'}</td><td>{detail || '—'}</td><td>{stamp(r.created_at)}</td>
        {!audit && <td><Badge value={r.status} /></td>}<td><ChevronRight size={17} /></td></tr>
    })}</tbody></table>
}

const auditEvents = Object.keys(labels).slice(Object.keys(labels).indexOf('WARN'))
export default function Records({ section, open, revision }) {
  const [params] = useSearchParams()
  const [title,, ,states] = sections[section]
  const [filters, setFilters] = useState(() => states?.includes(params.get('status')) ? { status: params.get('status') } : {})
  const [page, change] = useState(1)
  const state = useResource('admin/' + section, { ...filters, page, limit: 15 }, revision)
  const audit = section === 'audit-logs'
  const cases = ['reports','appeals'].includes(section)
  const targets = ['USER','POST','COMMENT','DATING_PROFILE', ...(audit ? ['REPORT','APPEAL'] : [])]
  const filter = query => { change(1); setFilters(query) }
  return <>
    <div className="gan-admin-title"><h1>{title}</h1></div>
    <form className="gan-admin-filter" onSubmit={e => { e.preventDefault(); filter(Object.fromEntries([...new FormData(e.currentTarget)].filter(([,v]) => v.trim()))) }}
      onReset={() => filter({})}>
      <div className="gan-admin-tools">
        <label className="gan-admin-search"><Search size={17} /><input name={audit ? 'targetId' : 'q'} type="search" maxLength={audit ? 50 : 255}
          aria-label="Tìm kiếm" placeholder={audit ? 'Mã đối tượng' : section === 'users' ? 'Tên, email hoặc mã tài khoản' : 'Tìm kiếm…'} /></label>
        {states && <select name="status" aria-label="Trạng thái" value={filters.status || ''} onChange={e => filter({ ...filters, status: e.target.value || undefined })}>
          <option value="">Mọi trạng thái</option>{states.map(k => <option key={k} value={k}>{labels[k]}</option>)}</select>}
        {(cases || audit) && <select name="targetType" aria-label="Đối tượng"><option value="">Mọi đối tượng</option>{targets.map(k => <option key={k} value={k}>{labels[k]}</option>)}</select>}
        {section === 'users' && <select name="verified" aria-label="Xác thực email"><option value="">Tất cả email</option><option value="true">Đã xác thực</option><option value="false">Chưa xác thực</option></select>}
        {audit && <select name="action" aria-label="Thao tác"><option value="">Mọi thao tác</option>{auditEvents.map(k => <option key={k} value={k}>{labels[k]}</option>)}</select>}
        <button className="case-btn filled"><Filter size={15} />Áp dụng</button><button className="case-btn" type="reset">Đặt lại</button>
      </div>
      {section !== 'users' && <details><summary>Lọc nâng cao</summary>
        <small>Để lọc theo thời gian, chọn cả hai ngày theo giờ Việt Nam, tối đa 366 ngày.</small>
        <div className="gan-admin-tools">
        <label>Từ ngày<input name="from" type="date" /></label><label>Đến ngày<input name="to" type="date" /></label>
        {['posts','comments'].includes(section) && <label>Tác giả<input name="author" maxLength={100} /></label>}
        {section === 'reports' && <label>Mã danh mục<input name="categoryId" maxLength={50} /></label>}
        {audit && ['actorAccountId','actionId','requestId'].map((k,i) => <label key={k}>{['Mã quản trị viên','Mã quyết định','Mã yêu cầu'][i]}<input name={k} maxLength={50} /></label>)}
      </div></details>}
    </form>
    <section className="gan-admin-box gan-admin-list"><Result state={state}><Rows section={section} data={state.data} open={open} /></Result>
      <Pager meta={state.meta} change={change} /></section>
  </>
}
