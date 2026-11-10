import { useNavigate } from 'react-router-dom'
import { searchPath } from '../../services/searchPath.js'
import Icon from './Icon.jsx'

export default function TopbarSearch() {
  const navigate = useNavigate()
  function submit(event) {
    event.preventDefault()
    const query = new FormData(event.currentTarget).get('q').trim()
    navigate(query ? searchPath(query) : '/search')
  }
  return <form className="topbar-search" role="search" aria-label="Tìm kiếm trên Gần" onSubmit={submit}>
    <Icon name="search" size={18} />
    <label className="sr-only" htmlFor="global-search">Tìm người hoặc bài viết</label>
    <input id="global-search" name="q" type="search" maxLength={200} placeholder="Tìm người, tìm câu chuyện…" autoComplete="off" />
    <button type="submit" aria-label="Tìm kiếm"><Icon name="arrow" size={17} /></button>
  </form>
}
