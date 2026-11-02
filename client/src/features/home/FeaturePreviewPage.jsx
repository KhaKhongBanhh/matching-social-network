import { Link } from 'react-router-dom'
import Icon from '../../components/ui/Icon.jsx'

export default function FeaturePreviewPage({ title, icon, description, detail }) {
  return <section className="preview-page">
    <p className="eyebrow">KHÔNG GIAN CỦA BẠN</p><h1>{title}</h1><p className="page-description">{description}</p>
    <div className="empty-state"><span className="empty-icon"><Icon name={icon} size={42} /></span><span className="outline-tag">Đang chuẩn bị</span>
      <h2>Một không gian mới đang thành hình.</h2><p>{detail}</p><Link to="/" className="button button--dark">Về trang tổng quan <Icon name="arrow" size={18} /></Link>
    </div>
  </section>
}
