import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import { I18nProvider } from './contexts/I18nContext'
import AppLayout from './layouts/AppLayout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import UploadCenter from './pages/UploadCenter'
import Library from './pages/Library'
import Links from './pages/Links'
import Streams from './pages/Streams'
import BrandSettings from './pages/BrandSettings'
import Ads from './pages/Ads'
import PublicShare from './pages/PublicShare'
import PublicLive from './pages/PublicLive'
import Shield from './pages/Shield'
import PublicShield from './pages/PublicShield'

export default function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/s/:slug" element={<PublicShare />} />
            <Route path="/live/:slug" element={<PublicLive />} />
            <Route path="/embed/s/:slug" element={<PublicShare embed />} />
            <Route path="/embed/live/:slug" element={<PublicLive embed />} />
            <Route path="/shield/:slug" element={<PublicShield />} />
            <Route path="/embed/shield/:slug" element={<PublicShield embed />} />
            <Route element={<AppLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="upload" element={<UploadCenter />} />
              <Route path="library" element={<Library />} />
              <Route path="links" element={<Links />} />
              <Route path="streams" element={<Streams />} />
              <Route path="shield" element={<Shield />} />
              <Route path="ads" element={<Ads />} />
              <Route path="brand" element={<BrandSettings />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </I18nProvider>
  )
}
