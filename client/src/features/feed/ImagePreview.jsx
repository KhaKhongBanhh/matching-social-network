import { useEffect, useRef } from 'react'
import Icon from '../../components/ui/Icon.jsx'

export default function ImagePreview({ file, index, onRemove, disabled }) {
  const image = useRef(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    image.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  return <div className="composer-preview">
    <img ref={image} alt={`Ảnh đã chọn ${index + 1}: ${file.name}`} />
    <button type="button" aria-label={`Gỡ ảnh ${index + 1}: ${file.name}`} onClick={onRemove} disabled={disabled}><Icon name="close" size={16} /></button>
    <span>{index + 1}</span>
  </div>
}
