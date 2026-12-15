import { useState } from 'react'
import { Link } from 'react-router-dom'
import { labels, stamp } from '../admin/config.js'
import { useSubmit } from './useResource.js'
import { Reason, SubmitError } from './controls.jsx'

export default function LockedAppeal() {
  const pending = useSubmit()
  const [email, sent] = useState('')
  const [lookup, mode] = useState(false)
  const [answer, finish] = useState(null)
  const reset = () => { sent(''); finish(null); pending.reset() }
  return <section className="case-locked">
    <h1>Khiếu nại khóa tài khoản</h1>
    {answer ? <div role="status">
      {lookup ? <><p>Lý do khóa · {answer.lock.reason}</p>
        <p>{answer.lock.expires_at ? 'Hết hạn lúc ' + stamp(answer.lock.expires_at) : 'Chưa có ngày mở khóa'}</p>
        <p>{answer.appeal ? labels[answer.appeal.status] : 'Chưa có khiếu nại.'}</p><p>{answer.appeal?.decision_reason}</p></>
        : <p>Đã tiếp nhận khiếu nại. Bạn có thể tra cứu kết quả bằng mã mới.</p>}
      <button className="case-btn" onClick={reset}>Quay lại</button>
    </div> : <form key={email} className="case-form" onSubmit={e => {
      e.preventDefault()
      const data = new FormData(e.currentTarget)
      if (!email) {
        const value = data.get('email').trim()
        pending.submit('appeals/locked/code', { email: value }, () => sent(value), false)
      } else pending.submit('appeals/locked' + (lookup ? '/status' : ''),
        { email, code: data.get('code'), ...(!lookup && { reason: data.get('reason').trim() }) }, res => finish(res.data), false)
    }}>
      {!email ? <>
        <label>Bạn muốn<select value={lookup ? 'status' : 'send'} onChange={e => mode(e.target.value === 'status')}>
          <option value="send">Gửi khiếu nại</option><option value="status">Tra cứu kết quả</option></select></label>
        <label>Email đăng ký<input name="email" type="email" required autoComplete="email" maxLength={255} /></label>
      </> : <>
        <p>Nếu tài khoản đủ điều kiện, mã đã được gửi đến {email}. Mã dùng một lần trong 10 phút.</p>
        <label>Mã xác nhận<input name="code" required autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} /></label>
        {!lookup && <><Reason label="Lý do khiếu nại" /><small>Mỗi lệnh khóa được khiếu nại một lần.</small></>}
      </>}
      <SubmitError error={pending.error} />
      <button className="case-btn filled" disabled={pending.busy}>{pending.busy ? 'Đang gửi…' : !email ? 'Nhận mã qua email' : lookup ? 'Tra cứu' : 'Gửi khiếu nại'}</button>
      {email && <button className="case-btn" type="button" disabled={pending.busy} onClick={reset}>Đổi email hoặc xin mã mới sau 60 giây</button>}
    </form>}
    <Link className="text-link" to="/login">Về đăng nhập</Link>
  </section>
}
