import { Navigate, Outlet } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import Brand from '../components/Brand'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'

export default function AppLayout() {
  const { session, loading, signOut } = useAuth()
  const { t, toggle } = useI18n()

  if (loading) return <div className="min-h-screen grid place-items-center text-muted">…</div>
  if (!session) return <Navigate to="/login" replace />

  return (
    <div className="min-h-screen">
      <header className="h-16 border-b border-line bg-navy-900/80 flex items-center justify-between px-4 md:px-8">
        <Brand />
        <div className="flex items-center gap-2">
          <button onClick={toggle} className="btn-ghost">{t('language')}</button>
          <button onClick={signOut} className="btn-ghost" aria-label={t('signOut')}>
            <LogOut className="w-4 h-4" /> <span className="hidden sm:inline">{t('signOut')}</span>
          </button>
        </div>
      </header>
      <main className="p-4 md:p-8 max-w-6xl mx-auto"><Outlet /></main>
    </div>
  )
}
