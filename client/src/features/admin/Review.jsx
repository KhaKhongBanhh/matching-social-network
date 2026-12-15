import { useEffect, useRef, useState } from 'react'
import { Panel, Pager, Reason, Result, SubmitError } from '../safety/controls.jsx'
import { useResource, useSubmit } from '../safety/useResource.js'
import { Badge } from './Records.jsx'
import { labels, link, sections, permissions, resources, stamp, decisionBody } from './config.js'

function Fields({ rows }) {
  return <dl className="case-fields">{rows.filter(([,v]) => v != null && v !== '').map(([k,v]) =>
    <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
}

function Media({ path, file }) {
  const state = useResource(path + '/media/' + encodeURIComponent(file.media_id), {}, 0, 'blob')
  return <Result state={state}>{state.data && (file.type === 'VIDEO'
    ? <video controls preload="metadata" src={state.data} /> : <img alt="Ảnh đính kèm" src={state.data} />)}</Result>
}

function History({ path, can, start }) {
  const [page, change] = useState(1)
  const state = useResource(path + '/actions', { page, limit: 5 })
  return <section><h3>Lịch sử xử lý</h3><Result state={state}>{state.data?.map(a =>
    <div className="gan-admin-entry" key={a.action_id}>
      <div className="gan-admin-row"><strong>{labels[a.action]}</strong><Badge value={a.status} /></div>
      <small>{stamp(a.created_at)} · {labels[a.target_type]}</small><p>{a.reason}</p>
      {a.reversal_reason && <p>Lý do gỡ · {a.reversal_reason}</p>}
      {a.status === 'ACTIVE' && can(permissions[a.action]) && <button className="case-btn" onClick={() => start('reverse', a.action_id, a.action)}>Gỡ quyết định</button>}
    </div>)}</Result><Pager meta={state.meta} change={change} /></section>
}

const reverse = { LOCK: 'Mở khóa', REMOVE: 'Khôi phục', SUSPEND: 'Gỡ đình chỉ' }
const verbs = { ...labels, DISMISSED: 'Bác báo cáo', RESOLVED: 'Xử lý báo cáo', APPROVED: 'Chấp thuận', REJECTED: 'Từ chối' }
function Decision({ task, row, can, cancel, send, pending }) {
  const heading = useRef(null)
  useEffect(() => { heading.current.focus() }, [])
  const [choice, choose] = useState('')
  const allowed = !row.content_type || !row.content_id ? [] : ['WARN','LOCK', ...(['POST','COMMENT'].includes(row.content_type) ? ['REMOVE'] : []),
    ...(row.content_type === 'DATING_PROFILE' ? ['SUSPEND'] : [])].filter(k => can(permissions[k]))
  const timed = ['LOCK','SUSPEND'].includes(choice || task.kind)
  const title = task.kind === 'reverse' ? reverse[task.original] : verbs[task.kind]
  return <form className="case-form gan-admin-decision" onSubmit={e => {
    e.preventDefault()
    const body = decisionBody(task.kind, new FormData(e.currentTarget))
    if (body.expiresAt && Date.parse(body.expiresAt) <= Date.now()) {
      const input = e.currentTarget.elements.expiresAt
      input.setCustomValidity('Chọn thời điểm trong tương lai theo giờ Việt Nam.')
      input.reportValidity()
      return
    }
    send(task.path, body)
  }}>
    <h3 tabIndex={-1} ref={heading}>{title}</h3>
    {task.kind === 'RESOLVED' && <label>Biện pháp<select name="action" value={choice} onChange={e => choose(e.target.value)}>
      <option value="">Không áp dụng chế tài</option>
      {allowed.map(k => <option key={k} value={k}>{labels[k]}</option>)}</select></label>}
    {timed && <label>Hết hạn (giờ Việt Nam)<input name="expiresAt" type="datetime-local" max="9999-12-31T23:59"
      onInput={e => e.target.setCustomValidity('')} /><small>Để trống nếu chưa có thời hạn.</small></label>}
    {(choice || task.kind) === 'LOCK' && <p>Người dùng sẽ bị đăng xuất khỏi mọi thiết bị.</p>}
    {task.kind === 'APPROVED' && <p>{row.action_id ? 'Quyết định gốc sẽ được gỡ nếu còn hiệu lực.' : 'Hồ sơ cũ chưa liên kết quyết định. Chỉ ghi nhận kết quả.'}</p>}
    <Reason /><small>Người được xử lý có thể đọc lý do. Không ghi thông tin người báo cáo.</small>
    <SubmitError error={pending.error} />
    <div className="gan-admin-actions"><button className="case-btn" type="button" disabled={pending.busy} onClick={cancel}>Hủy</button>
      <button className="case-btn filled" disabled={pending.busy}>{pending.busy ? 'Đang lưu…' : 'Xác nhận'}</button></div>
  </form>
}

function Evidence({ row, can }) {
  const type = row.content_type || row.target_type
  const id = row.content_id || row.target_id
  const section = resources[type]
  const userReport = row.content_type === 'USER'
  const path = section && id && can(sections[section][1]) ? (userReport ? 'admin/users' : link(section, id)) : null
  const state = useResource(path, userReport ? { q: id } : {})
  if (!path) return null
  const data = userReport ? state.data?.find(u => u.user_id === id) : state.data
  return <details className="gan-admin-evidence" open><summary>Đối tượng liên quan</summary>
    <Result state={state}>{data && <><strong>{data.full_name || data.username}</strong> <Badge value={data.status} />
      <p>{data.content || data.bio || data.username}</p>
      <div className="gan-admin-media">{data.media?.map(file => <Media key={file.media_id} file={file} path={path} />)}</div></>}</Result>
  </details>
}

function auditState(state) {
  if (!state) return null
  const words = { locked: 'Khóa', removed: 'Gỡ', suspended: 'Đình chỉ', issued: 'Cảnh cáo' }
  return Object.entries(state).map(([k,v]) => k === 'status' ? labels[v] : words[k] + (v ? ' · Có' : ' · Không')).join(', ')
}

export default function Review({ type, record, can, close, done, revision }) {
  const [task, assign] = useState(null)
  const id = record[sections[type][2]]
  const path = link(type, id)
  const audit = type === 'audit-logs'
  const detail = useResource(audit ? null : path, {}, revision)
  const r = audit ? record : detail.data
  const pending = useSubmit()
  const cases = type === 'reports' || type === 'appeals'
  const start = (kind, actionId, original) => {
    pending.reset()
    const suffix = { WARN: '/warnings', LOCK: '/locks', REMOVE: '/removals', SUSPEND: '/suspensions' }
    assign({ kind, original, path: kind === 'reverse' ? link('actions', actionId) + '/reverse' : path + (suffix[kind] || '/decision') })
  }
  const send = (url, body) => pending.submit(url, body, result => done(result.message))
  const action = (key, label = verbs[key]) => <button className="case-btn" onClick={() => start(key)}>{label}</button>
  const undo = (k, code) => code && <button className="case-btn" onClick={() => start('reverse', code, k)}>{reverse[k]}</button>
  const fields = r && [
    ['Mã bản ghi', id], ['Thời gian', stamp(r.created_at)], ['Tài khoản', r.username], ['Email', r.email],
    ['Loại đối tượng', labels[r.content_type || r.target_type]], ['Mã đối tượng', r.content_id || r.target_id],
    ['Danh mục', r.category_name], ['Mã người gửi', r.reporter_id], ['Mã người bị báo cáo', r.reported_id],
    ['Mã thành viên', r.user_id], ['Mã tài khoản', type !== 'users' && r.account_id || null],
    ['Mã quản trị viên', r.actor_account_id || r.reviewed_by], ['Mã yêu cầu', r.request_id],
    ['Mã báo cáo', type === 'appeals' ? r.report_id : null], ['Mã quyết định', r.action_id || r.lock_action_id || r.removal_action_id || r.suspension_action_id],
    ['Thao tác', labels[r.action]], ['Trước', auditState(r.before_state)], ['Sau', auditState(r.after_state)],
    ['Quyền xem', labels[r.visibility]], ['Bài viết gốc', type === 'comments' ? r.post_id : null],
    ['Mục tiêu', r.dating_goal], ['Sở thích', r.interest_tags?.join(', ')],
    ['Lý do xử lý', r.lock_reason || r.removal_reason || r.suspension_reason || r.resolution_reason || r.action_reason],
    ['Kết quả xét duyệt', r.decision_reason], ['Hết hạn', (r.locked_until || r.suspended_until || r.expires_at) ? stamp(r.locked_until || r.suspended_until || r.expires_at) : null],
  ]
  return <Panel side title={sections[type][0]} busy={pending.busy} close={close}>
    <Result state={detail}>{r && <>
      <div className="gan-admin-row"><h3>{r.full_name || r.category_name || labels[r.action] || sections[type][0]}</h3><Badge value={r.status} /></div>
      <p className="gan-admin-copy">{r.content || r.description || r.reason || r.bio || r.profile?.bio}</p>
      {cases && <small>{labels[r.content_type || r.target_type] || 'Hồ sơ cũ'} · {stamp(r.created_at)}</small>}
      {r.action_reason && <p>Lý do xử lý · {r.action_reason}</p>}
      {r.decision_reason && <p>Kết quả · {r.decision_reason}</p>}
      {task ? <Decision task={task} row={r} can={can} send={send} pending={pending} cancel={() => { assign(null); pending.reset() }} /> : <>
        <div className="gan-admin-actions">
          {type === 'users' && <>{can('USER_WARN') && action('WARN')}{r.lock_action_id ? undo('LOCK', r.lock_action_id) : r.is_active && action('LOCK')}</>}
          {['posts','comments'].includes(type) && (r.removal_action_id ? undo('REMOVE', r.removal_action_id) : action('REMOVE'))}
          {type === 'dating-profiles' && (r.suspension_action_id ? undo('SUSPEND', r.suspension_action_id) : action('SUSPEND'))}
          {type === 'reports' && r.status === 'PENDING' && <button className="case-btn filled" disabled={pending.busy} onClick={() => pending.submit(path + '/review', {}, result => done(result.message, true))}>Tiếp nhận</button>}
          {type === 'reports' && r.status === 'REVIEWED' && <>{action('RESOLVED')}{action('DISMISSED')}</>}
          {type === 'appeals' && r.status === 'PENDING' && <>{(!r.action_id || can(permissions[r.action])) && action('APPROVED')}{action('REJECTED')}</>}
        </div>
        <SubmitError error={pending.error} />
      </>}
      {cases && <Evidence row={r} can={can} />}
      {r.media && <div className="gan-admin-media">{r.media.map(file => <Media key={file.media_id} file={file} path={path} />)}</div>}
      {cases ? <details className="gan-admin-evidence"><summary>Thông tin hồ sơ và mã đối chiếu</summary><Fields rows={fields} /></details> : <Fields rows={fields} />}
      {r.actions?.map(a => <p key={a.action_id}>{labels[a.action]} · {a.action_id}</p>)}
      {type === 'users' && !task && <History path={path} can={can} start={start} />}
    </>}</Result>
  </Panel>
}
