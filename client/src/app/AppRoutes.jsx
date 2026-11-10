import { Route, Routes } from 'react-router-dom'
import AppLayout from '../layouts/AppLayout.jsx'
import AuthLayout from '../layouts/AuthLayout.jsx'
import HomePage from '../features/home/HomePage.jsx'
import FeaturePreviewPage from '../features/home/FeaturePreviewPage.jsx'
import RegisterPage from '../features/auth/RegisterPage.jsx'
import VerifyEmailPage from '../features/auth/VerifyEmailPage.jsx'
import ForgotPasswordPage from '../features/auth/ForgotPasswordPage.jsx'
import LoginPage from '../features/auth/LoginPage.jsx'
import RequireAuth from '../features/auth/RequireAuth.jsx'
import MyProfilePage from '../features/profile/MyProfilePage.jsx'
import FeedPage from '../features/feed/FeedPage.jsx'
import PostDetailPage from '../features/feed/PostDetailPage.jsx'
import NotificationsPage from '../features/notifications/NotificationsPage.jsx'
import SearchPage from '../features/search/SearchPage.jsx'
import { lazy, Suspense } from 'react'
const CreateGroupPage = lazy(() => import('../features/messages/CreateGroupPage.jsx'))
const MessagesPage = lazy(() => import('../features/messages/MessagesPage.jsx'))
const DatingPage = lazy(() => import('../features/dating/DatingPage.jsx'))
const SettingsPage = lazy(() => import('../features/settings/SettingsPage.jsx'))
const SavedPostsPage = lazy(() => import('../features/saved/SavedPostsPage.jsx'))
import FriendsPage from '../features/friends/FriendsPage.jsx'
import UserProfilePage from '../features/profile/UserProfilePage.jsx'
import ConnectionPage from '../features/development/ConnectionPage.jsx'
import NotFoundPage from '../features/home/NotFoundPage.jsx'
import RouteFocus from './RouteFocus.jsx'
import PageLoading from '../components/ui/PageLoading.jsx'
import { featurePages } from './navigation.js'

export default function AppRoutes() {
  return <>
    <RouteFocus />
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route element={<RequireAuth />}>
          {Object.entries(featurePages).filter(([path]) => !['profile', 'feed', 'friends', 'notifications', 'search', 'messages', 'dating'].includes(path)).map(([path, page]) => (
            <Route key={path} path={path} element={<FeaturePreviewPage {...page} />} />
          ))}
          <Route path="profile" element={<MyProfilePage />} />
          <Route path="settings" element={<Suspense fallback={<PageLoading>Đang mở Cài đặt…</PageLoading>}><SettingsPage /></Suspense>} />
          <Route path="feed" element={<FeedPage />} />
          <Route path="saved" element={<Suspense fallback={<PageLoading>Đang mở bài viết đã lưu…</PageLoading>}><SavedPostsPage /></Suspense>} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="search" element={<SearchPage />} />
          <Route path="dating" element={<Suspense fallback={<PageLoading>Đang mở Hẹn hò…</PageLoading>}><DatingPage /></Suspense>} />
          <Route path="messages" element={<Suspense fallback={<PageLoading>Đang tải tin nhắn…</PageLoading>}><MessagesPage /></Suspense>} />
          <Route path="messages/new" element={<Suspense fallback={<PageLoading>Đang tải trang tạo nhóm…</PageLoading>}><CreateGroupPage /></Suspense>} />
          <Route path="messages/:conversationId" element={<Suspense fallback={<PageLoading>Đang tải tin nhắn…</PageLoading>}><MessagesPage /></Suspense>} />
          <Route path="posts/:postId" element={<PostDetailPage />} />
          <Route path="friends" element={<FriendsPage />} />
          <Route path="users/:userId" element={<UserProfilePage />} />
        </Route>
        {import.meta.env.DEV && <Route path="dev/connection" element={<ConnectionPage />} />}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route element={<AuthLayout />}>
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="verify-email" element={<VerifyEmailPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
      </Route>
    </Routes>
  </>
}
