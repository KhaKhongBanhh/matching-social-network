import { Link } from 'react-router-dom'
import { messagePostLinks } from './postLinks.js'

export default function MessageText({ content }) {
  return messagePostLinks(content, window.location.origin).map((part, index) => part.path
    ? <Link className="message-post-link" key={index} to={part.path} state={{ from: window.location.pathname }} aria-label="Xem bài viết được chia sẻ">{part.text}</Link>
    : part.text)
}
