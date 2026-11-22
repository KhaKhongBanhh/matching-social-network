import { BrowserRouter } from 'react-router-dom'
import AppRoutes from './app/AppRoutes.jsx'
import AuthProvider from './features/auth/AuthProvider.jsx'
import './App.css'
import './features/auth/auth.css'

export default function App() {
  return <AuthProvider><BrowserRouter><AppRoutes /></BrowserRouter></AuthProvider>
}
