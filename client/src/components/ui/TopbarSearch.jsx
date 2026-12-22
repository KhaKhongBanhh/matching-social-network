import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import PeopleSearchInput from '../../features/search/PeopleSearchInput.jsx'
import { searchPath } from '../../services/searchPath.js'
import Icon from './Icon.jsx'

export default function TopbarSearch() {
  const navigate = useNavigate()
  const { key } = useLocation()
  const [draft, setDraft] = useState('')
  function submit(event) {
    event.preventDefault()
    const query = new FormData(event.currentTarget).get('q').trim()
    navigate(query ? searchPath(query) : '/search')
  }
  return <form className="topbar-search" role="search" aria-label="Tìm kiếm trên Gần" onSubmit={submit}>
    <Icon name="search" size={18} />
    <label className="sr-only" htmlFor="global-search">Tìm người hoặc bài viết</label>
    <PeopleSearchInput key={key} id="global-search" name="q" maxLength={200} placeholder="Tìm người, tìm câu chuyện…"
      value={draft} onValueChange={setDraft} />
    <button type="submit" aria-label="Tìm kiếm"><Icon name="arrow" size={17} /></button>
  </form>
}
