import { useEffect, useRef, useState } from 'react'
import Button from '../../components/ui/Button.jsx'
import { checkHealth } from './healthService.js'

export default function ConnectionPage() {
  const [result, setResult] = useState({ state: 'idle' })
  const activeRequest = useRef(null)
  useEffect(() => () => activeRequest.current?.abort(), [])

  async function handleCheck() {
    activeRequest.current?.abort()
    const controller = new AbortController()
    activeRequest.current = controller
    setResult({ state: 'loading' })
    try {
      const payload = await checkHealth({ signal: controller.signal })
      if (!controller.signal.aborted) setResult({ state: 'success', payload })
    } catch (error) {
      if (!controller.signal.aborted) setResult({ state: 'error', message: error.message })
    }
  }

  return <section>
    <p className="eyebrow">CÔNG CỤ PHÁT TRIỂN · CHỈ CÓ TRONG DEV</p><h1>Kiểm tra kết nối backend</h1>
    <p className="page-description">Trang này gửi yêu cầu thật tới health endpoint. Không sử dụng dữ liệu giả hoặc thay đổi database.</p>
    <div className="connection-panel"><p>Đích API: <code>{import.meta.env.VITE_API_BASE_URL || '/api'}/health</code>. Khi dùng cấu hình mặc định, Vite chuyển tiếp tới backend ở cổng 3000.</p>
      <Button onClick={handleCheck} disabled={result.state === 'loading'}>{result.state === 'loading' ? 'Đang kiểm tra…' : 'Kiểm tra kết nối'}</Button>
      <div className="connection-result" data-state={result.state} role="status" aria-live="polite" aria-busy={result.state === 'loading'}>
        {result.state === 'idle' && <p>Chưa kiểm tra. Hãy khởi động backend rồi nhấn nút phía trên.</p>}
        {result.state === 'loading' && <p>Đang chờ phản hồi từ máy chủ…</p>}
        {result.state === 'success' && <><p>Kết nối thành công. Backend đã trả về trạng thái OK.</p><pre>{JSON.stringify(result.payload, null, 2)}</pre></>}
        {result.state === 'error' && <><p>Chưa kết nối được: {result.message}</p><p>Kiểm tra Docker/PostgreSQL, backend và API_PROXY_TARGET. Xem hướng dẫn trong client/README.md.</p></>}
      </div>
    </div>
  </section>
}
