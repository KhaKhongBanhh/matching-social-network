import { Link } from 'react-router-dom'
import Icon from '../../components/ui/Icon.jsx'

const spaces = [
  { to: '/feed', icon: 'feed', color: 'orange', label: '01 / CHIA SẺ', title: 'Chuyện của mỗi ngày', text: 'Một bức ảnh, một suy nghĩ, một điều bạn muốn kể.' },
  { to: '/friends', icon: 'people', color: 'green', label: '02 / KẾT NỐI', title: 'Thêm một người bạn', text: 'Tìm thấy nhau qua những điều cả hai cùng quan tâm.' },
  { to: '/dating', icon: 'heart', color: 'pink', label: '03 / GẶP GỠ', title: 'Biết đâu, là một nửa', text: 'Dành chỗ cho những cuộc gặp gỡ thật sự có ý nghĩa.' },
]

export default function HomePage() {
  return <div className="home-page">
    <div className="page-intro"><div><p className="eyebrow">CHÀO BẠN, MỪNG BẠN GHÉ QUA</p><h1>Cùng nhau, gần hơn.</h1></div><span className="outline-tag"><span className="status-dot" />Không gian kết nối mới</span></div>
    <section className="welcome-banner" aria-labelledby="welcome-title">
      <div className="welcome-copy"><span className="banner-label"><Icon name="spark" size={16} /> BẮT ĐẦU TỪ MỘT LỜI CHÀO</span>
        <h2 id="welcome-title">Những điều nhỏ.<br />Những kết nối <em>thật.</em></h2>
        <p>Chia sẻ điều bạn yêu thích, gặp những người đồng điệu và để mỗi ngày có thêm một câu chuyện mới.</p>
        <Link to="/register" className="button button--dark">Khám phá cùng Gần <Icon name="arrow" size={18} /></Link>
        <span className="banner-footnote">Một nơi để là chính mình.</span>
      </div>
      <div className="connection-art" aria-hidden="true">
        <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
        <span className="art-spark">✳</span><span className="art-dot" />
        <div className="art-bubble bubble-hello">Chào bạn!<span>rất vui được gặp bạn.</span></div>
        <div className="art-heart"><Icon name="heart" size={51} /></div>
        <div className="art-bubble bubble-common"><span>CÓ MỘT ĐIỂM CHUNG</span><strong>Cùng thích những<br />điều giản dị.</strong><div className="interest-chips"><i>Âm nhạc</i><i>Cà phê</i><i>Đi dạo</i></div></div>
        <span className="art-caption">BẠN + MỘT CHÚT TÒ MÒ</span>
      </div>
    </section>
    <section className="spaces-section" aria-labelledby="spaces-title">
      <div className="section-heading"><div><p className="eyebrow">MỘT NƠI, NHIỀU CÁCH KẾT NỐI</p><h2 id="spaces-title">Bạn muốn bắt đầu từ đâu?</h2></div><span className="section-note">Theo nhịp của riêng bạn.</span></div>
      <div className="space-grid">{spaces.map(space => <Link key={space.to} to={space.to} className={`space-card space-card--${space.color}`}>
        <div className="space-card-top"><span className="space-icon"><Icon name={space.icon} size={26} /></span><Icon name="arrow" size={21} /></div>
        <span className="space-label">{space.label}</span><h3>{space.title}</h3><p>{space.text}</p>
        <span className="space-card-action">Tìm hiểu thêm <Icon name="arrow" size={16} /></span>
      </Link>)}</div>
    </section>
    <section className="bottom-note"><span className="note-icon"><Icon name="message" size={23} /></span><div><h2>Không cần một lời mở đầu hoàn hảo.</h2><p>Đôi khi, một câu “chào bạn” là đủ để bắt đầu.</p></div><Link to="/messages" className="text-link">Ghé không gian trò chuyện <Icon name="arrow" size={18} /></Link></section>
  </div>
}
