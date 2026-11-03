import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { featurePages } from './navigation.js'

export default function RouteFocus() {
  const { pathname } = useLocation()
  useEffect(() => {
    const key = pathname.split('/')[1]
    const title = featurePages[key]?.title || ({ '': 'Tổng quan', login: 'Đăng nhập', register: 'Tạo tài khoản', dev: 'Kiểm tra kết nối', users: 'Hồ sơ thành viên', posts: 'Chi tiết bài viết' })[key] || 'Không tìm thấy trang'
    document.title = `${title} · Gần`
    window.scrollTo({ top: 0, behavior: 'instant' })
    document.getElementById('main-content')?.focus({ preventScroll: true })
  }, [pathname])
  return null
}
