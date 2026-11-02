import { Route, Routes } from 'react-router-dom'
import AppLayout from '../layouts/AppLayout.jsx'
import AuthLayout from '../layouts/AuthLayout.jsx'
import HomePage from '../features/home/HomePage.jsx'
import FeaturePreviewPage from '../features/home/FeaturePreviewPage.jsx'
import AuthPreviewPage from '../features/auth/AuthPreviewPage.jsx'
import ConnectionPage from '../features/development/ConnectionPage.jsx'
import NotFoundPage from '../features/home/NotFoundPage.jsx'
import RouteFocus from './RouteFocus.jsx'
import { featurePages } from './navigation.js'

export default function AppRoutes() {
  return <>
    <RouteFocus />
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        {Object.entries(featurePages).map(([path, page]) => (
          <Route key={path} path={path} element={<FeaturePreviewPage {...page} />} />
        ))}
        {import.meta.env.DEV && <Route path="dev/connection" element={<ConnectionPage />} />}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route element={<AuthLayout />}>
        <Route path="login" element={<AuthPreviewPage mode="login" />} />
        <Route path="register" element={<AuthPreviewPage mode="register" />} />
      </Route>
    </Routes>
  </>
}
