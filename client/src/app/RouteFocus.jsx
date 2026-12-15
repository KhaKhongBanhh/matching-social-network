import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { featurePages } from './navigation.js'

export default function RouteFocus() {
  const { pathname } = useLocation()
  useEffect(() => {
    const key = pathname.split('/')[1]
    const title = featurePages[key]?.title || ({ admin: 'Quản trị', safety: 'Báo cáo và khiếu nại', 'locked-appeal': 'Khiếu nại khóa tài khoản', '': 'Tổng quan', login: 'Đăng nhập', register: 'Tạo tài khoản', dev: 'Kiểm tra kết nối', users: 'Hồ sơ thành viên', posts: 'Chi tiết bài viết', saved: 'Bài viết đã lưu' })[key] || 'Không tìm thấy trang'
    document.title = `${key === 'settings' ? 'Cài đặt tài khoản' : key === 'verify-email' ? 'Xác thực email' : key === 'forgot-password' ? 'Quên mật khẩu' : title} · Gần`
    window.scrollTo({ top: 0, behavior: 'instant' })
    document.getElementById('main-content')?.focus({ preventScroll: true })
  }, [pathname])
  return null
}
