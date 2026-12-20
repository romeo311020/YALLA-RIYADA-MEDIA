import { NavLink, Navigate, Outlet } from 'react-router-dom'
import { Film, Link2, LayoutDashboard, LogOut, Palette, Radio, UploadCloud } from 'lucide-react'
import Brand from '../components/Brand'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'

const linkCls = ({ isActive }: { isActive: boolean }) =>
  `inline-flex items-center gap-2 h-9 px-3 rounded-lg text-sm whitespace-nowrap transition-colors ${
    isActive ? 'bg-lime/10 text-lime' : 'text-white/70 hover:bg-white/5'
  }`

export default function AppLayout() {
  const { session, profile, loading, signOut } = useAuth()
  const { t, toggle } = useI18n()

  if (loading) return <div className="min-h-screen grid place-items-center text-muted">{t('loading')}</div>
  if (!session) return <Navigate to="/login" replace />

  if (!profile || !profile.is_active) {
    return (
      <main className="min-h-screen grid place-items-center px-4">
        <div className="card p-6 max-w-sm text-center space-y-3">
          <h1 className="text-lg font-bold">{t('pendingTitle')}</h1>
          <p className="text-sm text-muted">{t('pendingBody')}</p>
          <button onClick={signOut} className="btn-ghost mx-auto"><LogOut className="w-4 h-4" /> {t('signOut')}</button>
        </div>
      </main>
    )
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-navy-900/80">
        <div className="h-16 flex items-center justify-between px-4 md:px-8">
          <Brand />
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline text-xs text-muted border border-line rounded-md px-2 py-1">
              {t(`role_${profile.role}`)}
            </span>
            <button onClick={toggle} className="btn-ghost">{t('language')}</button>
            <button onClick={signOut} className="btn-ghost" aria-label={t('signOut')}>
              <LogOut className="w-4 h-4" /> <span className="hidden sm:inline">{t('signOut')}</span>
            </button>
          </div>
        </div>
        <nav className="flex gap-1 px-4 md:px-8 pb-2 overflow-x-auto" aria-label="main">
          <NavLink to="/" end className={linkCls}><LayoutDashboard className="w-4 h-4" /> {t('navDashboard')}</NavLink>
          <NavLink to="/upload" className={linkCls}><UploadCloud className="w-4 h-4" /> {t('navUpload')}</NavLink>
          <NavLink to="/library" className={linkCls}><Film className="w-4 h-4" /> {t('navLibrary')}</NavLink>
          {profile.role !== 'VIEWER' && <NavLink to="/links" className={linkCls}><Link2 className="w-4 h-4" /> {t('navLinks')}</NavLink>}
          {profile.role !== 'VIEWER' && <NavLink to="/streams" className={linkCls}><Radio className="w-4 h-4" /> {t('navStreams')}</NavLink>}
          {profile.role === 'ADMIN' && <NavLink to="/brand" className={linkCls}><Palette className="w-4 h-4" /> {t('navBrand')}</NavLink>}
        </nav>
      </header>
      <main className="p-4 md:p-8 max-w-6xl mx-auto"><Outlet /></main>
    </div>
  )
}
