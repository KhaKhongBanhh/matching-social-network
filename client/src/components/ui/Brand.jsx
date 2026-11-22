import { Link } from 'react-router-dom'

export default function Brand() {
  return <Link className="brand" to="/" aria-label="Gần — về trang tổng quan">
    <span className="brand-mark" aria-hidden="true"><i /><i /></span>
    <span>gần<span className="brand-period">.</span></span>
  </Link>
}
