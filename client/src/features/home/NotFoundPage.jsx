import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return <section className="empty-state"><p className="eyebrow">404 / KHÔNG TÌM THẤY TRANG</p><h1>Có lẽ bạn đã đi hơi xa.</h1><p>Đường dẫn này không tồn tại. Cùng quay lại và bắt đầu từ trang tổng quan nhé.</p><Link to="/" className="button button--dark">Về trang tổng quan</Link></section>
}
