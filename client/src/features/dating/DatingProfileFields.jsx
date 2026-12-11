import { useRef } from 'react'
import Icon from '../../components/ui/Icon.jsx'

export default function DatingProfileFields({ catalog, goal, tags, onGoal, onTags, disabled }) {
  const add = useRef(null)
  const list = useRef(null)
  const limit = catalog.max_interest_tags
  const full = tags.length >= limit

  function remove(id, event) {
    const buttons = Array.from(list.current.querySelectorAll('button'))
    const index = buttons.indexOf(event.currentTarget)
    onTags(tags.filter(value => value !== id))
    const neighbor = buttons[index + 1] ?? buttons[index - 1]
    if (neighbor) neighbor.focus()
    else add.current.focus()
  }

  return <fieldset className="dating-profile-fields" disabled={disabled}>
    <legend className="sr-only">Thông tin hiển thị trên hồ sơ Hẹn hò</legend>
    <div className="dating-form-field">
      <label htmlFor="dating-goal">Mục tiêu hẹn hò <span>(tùy chọn)</span></label>
      <select id="dating-goal" value={goal} onChange={event => onGoal(event.target.value)}
        aria-describedby="dating-fields-hint">
        <option value="">Chưa chọn mục tiêu</option>
        {goal && !catalog.goalsById.has(goal) && <option value={goal}>Mục tiêu đã lưu</option>}
        {catalog.goals.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
      <p id="dating-fields-hint" className="dating-muted">Mục tiêu và sở thích bạn chọn sẽ hiển thị trên hồ sơ Hẹn hò.</p>
    </div>
    <div className="dating-form-field">
      <div className="dating-field-count">
        <label htmlFor="dating-interest">Sở thích <span>(tùy chọn)</span></label>
        <small id="dating-interest-count" role="status">{tags.length} / {limit} sở thích</small>
      </div>
      {tags.length > 0 && <ul ref={list} className="dating-profile-tags" aria-label="Sở thích đã chọn">
        {tags.map(id => {
          const label = catalog.tagsById.get(id) ?? 'Sở thích đã lưu'
          return <li key={id}><button type="button" aria-label={'Bỏ sở thích ' + label}
            onClick={event => remove(id, event)}>{label}<Icon name="close" size={14} /></button></li>
        })}
      </ul>}
      <select id="dating-interest" ref={add} value="" disabled={full}
        aria-describedby="dating-interest-count"
        onChange={event => {
          const id = event.currentTarget.value
          if (id && !tags.includes(id) && !full) {
            onTags([...tags, id])
            if (tags.length + 1 === limit) list.current?.querySelector('button')?.focus()
          }
        }}>
        <option value="">{full ? 'Đã chọn đủ sở thích' : 'Thêm một sở thích'}</option>
        {catalog.interest_groups.map(group => <optgroup key={group.id} label={group.label}>
          {group.tags.map(item => <option key={item.id} value={item.id} disabled={tags.includes(item.id)}>{item.label}</option>)}
        </optgroup>)}
      </select>
    </div>
  </fieldset>
}
