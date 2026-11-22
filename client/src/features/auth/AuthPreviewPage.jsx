import { Link } from 'react-router-dom'
import Icon from '../../components/ui/Icon.jsx'

export default function AuthPreviewPage({ mode }) {
  const isLogin = mode === 'login'
  return <section className="auth-card"><span className="empty-icon"><Icon name="people" size={34} /></span><p className="eyebrow">{isLogin ? 'HẸN GẶP LẠI BẠN' : 'CHÀO MỪNG ĐẾN VỚI GẦN'}</p>
    <h1>{isLogin ? 'Đăng nhập' : 'Tạo tài khoản'}</h1><p>Luồng tài khoản đang được xây dựng. Bạn chưa thể {isLogin ? 'đăng nhập' : 'đăng ký'} ở phiên bản giao diện này.</p>
    <Link to="/" className="button button--dark">Khám phá giao diện <Icon name="arrow" size={18} /></Link><Link className="text-link" to={isLogin ? '/register' : '/login'}>{isLogin ? 'Xem trang tạo tài khoản' : 'Xem trang đăng nhập'}</Link>
  </section>
}
