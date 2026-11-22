import { Link } from 'react-router-dom'
import { userProfilePath } from '../../services/userProfilePath.js'
import './user-profile-link.css'

export default function UserProfileLink({ userId, viewerId, children, className = '', ...props }) {
  const to = userProfilePath(userId, viewerId)
  return to ? <Link to={to} className={`user-profile-link ${className}`} {...props}>{children}</Link> : children
}
