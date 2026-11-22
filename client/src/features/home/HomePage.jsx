import { Link } from 'react-router-dom'
import Icon from '../../components/ui/Icon.jsx'
import { useAuth } from '../auth/useAuth.js'
import './home.css'

const spaces = [
  { to: '/feed', icon: 'feed', color: 'orange', label: '01 / CHIA SẺ', title: 'Chuyện của mỗi ngày', text: 'Một bức ảnh, một suy nghĩ, một điều bạn muốn kể.' },
  { to: '/friends', icon: 'people', color: 'green', label: '02 / KẾT NỐI', title: 'Thêm một người bạn', text: 'Tìm thấy nhau qua những điều cả hai cùng quan tâm.' },
  { to: '/dating', icon: 'heart', color: 'pink', label: '03 / GẶP GỠ', title: 'Biết đâu, là một nửa', text: 'Dành chỗ cho những cuộc gặp gỡ thật sự có ý nghĩa.' },
]

export default function HomePage() {
  const { status, user } = useAuth()
  const signedIn = status === 'authenticated'
  const firstName = user?.full_name?.trim().split(/\s+/).at(-1)
  return <div className="home-page">
    <div className="page-intro home-intro"><div><p className="eyebrow">MỖI KẾT NỐI, MỘT CÂU CHUYỆN</p><h1>{signedIn && firstName ? `Chào ${firstName}, mừng bạn ghé qua.` : 'Rất vui vì có bạn ở đây.'}</h1></div><span className="home-intro-note">Một nơi để là chính mình.</span></div>
    <section className="welcome-banner" aria-labelledby="welcome-title">
      <div className="welcome-copy"><span className="banner-label"><span /> KẾT NỐI THEO CÁCH CỦA BẠN</span>
        <h2 id="welcome-title">Chậm lại một chút.<br />Gần nhau <em>hơn.</em></h2>
        <p>Chia sẻ điều bạn yêu thích, gặp những người đồng điệu và để mỗi ngày có thêm một câu chuyện mới.</p>
        <div className="home-hero-actions"><Link to={signedIn ? '/feed' : '/register'} className="button home-hero-primary">{signedIn ? 'Ghé bảng tin' : 'Bắt đầu câu chuyện'} <Icon name="arrow" size={18} /></Link><Link to={signedIn ? '/friends' : '/login'} className="home-hero-secondary">{signedIn ? 'Tìm một người bạn' : 'Tôi đã có tài khoản'}<Icon name="arrow" size={16} /></Link></div>
        <span className="banner-footnote">Những điều ý nghĩa bắt đầu từ một lời chào.</span>
      </div>
      <div className="connection-art" aria-hidden="true">
        <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
        <span className="art-spark"><Icon name="spark" size={34} /></span><span className="art-dot" />
        <div className="art-bubble bubble-hello">Chào bạn!<span>rất vui được gặp bạn.</span></div>
        <div className="art-heart"><Icon name="heart" size={51} /></div>
        <div className="art-bubble bubble-common"><span>CÓ MỘT ĐIỂM CHUNG</span><strong>Cùng thích những<br />điều giản dị.</strong><div className="interest-chips"><i>Âm nhạc</i><i>Cà phê</i><i>Đi dạo</i></div></div>
        <span className="art-caption">TỪ XA LẠ THÀNH THÂN QUEN.</span>
      </div>
    </section>
    <section className="spaces-section" aria-labelledby="spaces-title">
      <div className="section-heading"><div><p className="eyebrow">MỘT NƠI, NHIỀU CÁCH KẾT NỐI</p><h2 id="spaces-title">Bạn muốn bắt đầu từ đâu?</h2></div><span className="section-note">Theo nhịp của riêng bạn.</span></div>
      <div className="space-grid">{spaces.map(space => <Link key={space.to} to={space.to} className={`space-card space-card--${space.color}`}>
        <div className="space-card-top"><span className="space-icon"><Icon name={space.icon} size={26} /></span><Icon name="arrow" size={21} /></div>
        <span className="space-label">{space.label}</span><h3>{space.title}</h3><p>{space.text}</p>
        <span className="space-card-action">{space.to === '/feed' ? 'Mở bảng tin' : space.to === '/friends' ? 'Khám phá kết nối' : 'Ghé không gian hẹn hò'} <Icon name="arrow" size={16} /></span>
      </Link>)}</div>
    </section>
    <section className="bottom-note"><span className="note-icon"><Icon name="message" size={23} /></span><div><h2>Không cần một lời mở đầu hoàn hảo.</h2><p>Đôi khi, một câu “chào bạn” là đủ để bắt đầu.</p></div><Link to="/messages" className="text-link">Ghé không gian trò chuyện <Icon name="arrow" size={18} /></Link></section>
  </div>
}
