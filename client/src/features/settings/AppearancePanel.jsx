import { useId, useSyncExternalStore } from 'react'
import { appearanceStore } from './appearanceStore.js'

const modes = [
  { value: 'light', label: 'Sáng', description: 'Nền kem ngà, điểm nhấn mận khói.' },
  { value: 'dark', label: 'Tối', description: 'Nền than tím, điểm nhấn hồng đất.' },
  { value: 'system', label: 'Theo thiết bị', description: 'Tự chuyển theo chế độ sáng hoặc tối của thiết bị.' },
]

export default function AppearancePanel() {
  const id = useId()
  const preference = useSyncExternalStore(appearanceStore.subscribe, appearanceStore.getSnapshot)
  const headingId = id + '-heading'

  return <section className="settings-card" aria-labelledby={headingId}>
    <h2 id={headingId}>Giao diện</h2>
    <p className="settings-muted">Thay đổi chế độ màu cho toàn bộ Gần trên trình duyệt này.</p>
    <fieldset className="settings-preferences settings-appearance-options">
      <legend className="sr-only">Chế độ màu</legend>
      {modes.map(({ value, label, description }) => {
        const modeId = id + '-' + value
        return <label className="settings-preference" key={value}>
          <input type="radio" name={id + '-appearance'} value={value} checked={preference === value}
            aria-labelledby={modeId + '-label'} aria-describedby={modeId + '-description'}
            onChange={() => appearanceStore.setPreference(value)} />
          <span><strong id={modeId + '-label'}>{label}</strong><span id={modeId + '-description'}>{description}</span></span>
        </label>
      })}
    </fieldset>
  </section>
}
