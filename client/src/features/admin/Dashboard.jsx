import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, ArrowDownRight, Flag, MessagesSquare, CalendarDays } from 'lucide-react'
import { useResource } from '../safety/useResource.js'
import { Result } from '../safety/controls.jsx'
import { day, fmt } from './config.js'
import { Rows } from './Records.jsx'

const metrics = {
  users: { accounts: 'Người dùng mới', locked_accounts: 'Tài khoản bị khóa' },
  content: { posts: 'Bài viết', comments: 'Bình luận', post_likes: 'Lượt thích bài', post_reactions: 'Cảm xúc', comment_likes: 'Lượt thích bình luận' },
  dating: { matches: 'Kết đôi', profiles: 'Hồ sơ hẹn hò', likes: 'Lượt thích hẹn hò', active_matches: 'Cặp đang kết đôi', active_profiles: 'Hồ sơ hoạt động' },
  messages: { messages: 'Tin nhắn', conversations: 'Cuộc trò chuyện' },
  reports: { reports: 'Báo cáo', appeals: 'Khiếu nại', moderation_actions: 'Quyết định', confirmed_violations: 'Vi phạm xác nhận', resolved_reports: 'Đã xử lý', pending_reports: 'Báo cáo chờ xử lý', pending_appeals: 'Khiếu nại chờ xử lý' },
  ai: { flagged_messages: 'Tin bị AI đánh dấu', blocked_messages: 'Tin bị AI chặn' },
}
const names = Object.assign({}, ...Object.values(metrics))
const main = ['accounts','posts','matches','messages']
function Chart({ rows, metric }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(4, ...rows.map(row => row[metric]))
  const unit = 10 ** Math.floor(Math.log10(max / 4))
  const top = Math.ceil(max / 4 / unit) * unit * 4
  const marks = [0, 1, 2, 3, 4]
  const index = hover ?? rows.length - 1
  const point = rows[index]
  return <div className="gan-admin-chart">
    <div className="gan-admin-axis">{marks.map(i => <span key={i}>{fmt(top * (4 - i) / 4)}</span>)}</div>
    <div className="gan-admin-plot" onPointerLeave={() => setHover(null)} onPointerMove={event => {
      const { left, width } = event.currentTarget.getBoundingClientRect()
      const fraction = Math.max(0, Math.min(1, (event.clientX - left) / width))
      setHover(Math.round(fraction * (rows.length - 1)))
    }}>
      {marks.map(i => <i style={{ top: i * 25 + '%' }} key={i} />)}
      <svg viewBox="0 0 600 170" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="under-line" x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".2" /><stop offset="1" stopColor="currentColor" stopOpacity=".015" /></linearGradient></defs>
        {(() => {
          const line = rows.map((r,i) => (rows.length === 1 ? 300 : i * 600 / (rows.length - 1)) + ',' + (170 - 170 * r[metric] / top)).join(' ')
          return <><polygon fill="url(#under-line)" points={'0,170 ' + line + ' 600,170'} />
            <polyline fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" vectorEffect="non-scaling-stroke" points={line} /></>
        })()}
      </svg>
      {rows.map((r,i) => <div key={r.date} className={'gan-admin-sample' + (i === index ? ' current' : '')} style={{ left: (rows.length === 1 ? 50 : i * 100 / (rows.length - 1)) + '%' }}>
        {(rows.length <= 7 || i === index) && <b style={{ bottom: r[metric] / top * 100 + '%' }} />}
        {(i === 0 || i === rows.length - 1 || (i % Math.ceil(rows.length / 5) === 0 && i < rows.length * .86)) && <span>{day(r.date)}</span>}
      </div>)}
      <input type="range" aria-label={'Dữ liệu theo ngày của ' + names[metric]} min={0} max={rows.length-1} value={index}
        aria-valuetext={day(point.date) + ', ' + fmt(point[metric])} onChange={e => setHover(Number(e.target.value))} />
      <output>{day(point.date)} · {fmt(point[metric])}</output>
    </div>
  </div>
}

function Summary({ data: { groups, period }, can }) {
  const [metric, choose] = useState('accounts')
  const group = key => groups[Object.keys(metrics).find(name => Object.hasOwn(metrics[name], key))]
  const active = group(metric)
  const totals = Object.assign({}, ...Object.values(groups).map(g => g.totals))
  const values = Object.assign({}, ...Object.values(groups).map(g => g.metrics))
  return <>
    <section className="gan-admin-strip" aria-label="Hoạt động trong kỳ">{main.map(key => {
      const { current, change, change_percent: pct } = values[key]
      return <button key={key} aria-pressed={metric === key} onClick={() => choose(key)}>
        {names[key]}<strong>{fmt(current)}</strong><span className={change > 0 ? 'rise' : change < 0 ? 'fall' : ''}>
          {change !== 0 && (change > 0 ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />)}
          {pct === null ? 'Mới' : fmt(Math.abs(pct)) + '%'}</span> so với kỳ trước</button>
    })}</section>
    <div className="gan-admin-grid">
      <section className="gan-admin-box"><div className="gan-admin-row"><h2>Hoạt động theo ngày</h2>
        <select aria-label="Chỉ số biểu đồ" value={metric} onChange={e => choose(e.target.value)}>{Object.keys(values).map(k => <option key={k} value={k}>{names[k]}</option>)}</select></div>
        <small>{day(period.from)} – {day(period.to)} · {fmt(values[metric].current)} trong kỳ</small>
        <Chart key={metric + period.from + period.to} rows={active.daily} metric={metric} /></section>
      <section className="gan-admin-box gan-admin-queue"><h2>Cần xử lý</h2>
        {['reports','appeals'].map((name, i) => {
          const Tag = can('REPORT_REVIEW') ? Link : 'div'
          return <Tag key={name} className="gan-admin-task" {...(Tag === Link && { to: '/admin/' + name + '?status=PENDING' })}>
            {i ? <MessagesSquare size={19} /> : <Flag size={19} />}{names[name]}<strong>{fmt(totals['pending_' + name])}</strong>{Tag === Link && <ArrowRight size={16} />}</Tag>
        })}
        <h3>Trạng thái hiện tại</h3>
        {['locked_accounts', 'active_profiles', 'active_matches'].map(k => <div key={k} className="gan-admin-row"><span>{names[k]}</span><strong>{fmt(totals[k])}</strong></div>)}
      </section>
    </div>
    <details className="gan-admin-more"><summary>Tất cả số liệu</summary>
      <div className="gan-admin-totals">{Object.entries(totals).map(([k,v]) => <div key={k} className="gan-admin-row"><span>{k === 'accounts' ? 'Tổng tài khoản' : names[k]}</span><strong>{fmt(v)}</strong></div>)}</div>
    </details>
  </>
}

export default function Dashboard({ can, open, revision }) {
  const [days, setDays] = useState('7')
  const state = useResource('admin/dashboard', { days }, revision)
  const review = can('REPORT_REVIEW')
  const queue = useResource(review ? 'admin/reports' : null, { status: 'PENDING', limit: 5 }, revision)
  return <>
    <div className="gan-admin-title"><h1>Tổng quan</h1><label className="gan-admin-period"><CalendarDays size={16} />
      <select aria-label="Khoảng thời gian" value={days} onChange={e => setDays(e.target.value)}>{[7,30,90].map(n => <option key={n} value={n}>{n} ngày qua</option>)}</select></label></div>
    <Result state={state}>{state.data && <Summary data={state.data} can={can} />}</Result>
    {review && <section className="gan-admin-box gan-admin-list"><div className="gan-admin-row"><h2>Báo cáo chờ xử lý</h2><Link to="/admin/reports?status=PENDING">Xem tất cả <ArrowRight size={16} /></Link></div>
      <Result state={queue}><Rows section="reports" data={queue.data} open={open} /></Result></section>}
  </>
}
