import type { ReactNode } from 'react'
import { NavLink, Navigate, Outlet } from 'react-router-dom'
import {
  Film, LayoutDashboard, Link2, LogOut, Megaphone, Palette, Radio, UploadCloud, type LucideIcon,
} from 'lucide-react'
import Brand from '../components/Brand'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'

interface Item { to: string; end?: boolean; icon: LucideIcon; label: string; staff?: boolean; admin?: boolean; divider?: boolean }

const ITEMS: Item[] = [
  { to: '/', end: true, icon: LayoutDashboard, label: 'navDashboard' },
  { to: '/upload', icon: UploadCloud, label: 'navUpload' },
  { to: '/library', icon: Film, label: 'navLibrary' },
  { to: '/links', icon: Link2, label: 'navLinks', divider: true },
  { to: '/streams', icon: Radio, label: 'navStreams', staff: true },
  { to: '/ads', icon: Megaphone, label: 'navAds', staff: true },
  { to: '/brand', icon: Palette, label: 'navBrand', admin: true, divider: true },
]

const side = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 h-10 px-4 text-sm border-s-2 transition-colors ${
    isActive ? 'border-lime text-lime bg-white/[0.04] font-semibold' : 'border-transparent text-white/65 hover:text-white hover:bg-white/[0.03]'
  }`
const pill = ({ isActive }: { isActive: boolean }) =>
  `inline-flex items-center gap-2 h-9 px-3 rounded-[10px] text-sm whitespace-nowrap transition-colors ${
    isActive ? 'bg-lime/10 text-lime' : 'text-white/70 hover:bg-white/5'
  }`

export default function AppLayout() {
  const { session, profile, loading, signOut } = useAuth()
  const { t, toggle } = useI18n()

  if (loading) return <div className="min-h-screen grid place-items-center text-muted">{t('loading')}</div>
  if (!session) return <Navigate to="/login" replace />

  if (!profile || !profile.is_active) {
    return (
      <main className="min-h-screen grid place-items-center px-4 pitch-bg">
        <div className="card p-6 max-w-sm text-center space-y-3">
          <h1 className="text-lg font-bold">{t('pendingTitle')}</h1>
          <p className="text-sm text-muted">{t('pendingBody')}</p>
          <button onClick={signOut} className="btn-ghost mx-auto"><LogOut className="w-4 h-4" /> {t('signOut')}</button>
        </div>
      </main>
    )
  }

  const canStaff = profile.role === 'ADMIN' || profile.role === 'EDITOR'
  const items = ITEMS.filter((i) => (!i.staff || canStaff) && (!i.admin || profile.role === 'ADMIN'))
  const initials = (profile.full_name || profile.email || '?').trim().slice(0, 2).toUpperCase()

  const links = (cls: (a: { isActive: boolean }) => string, withDividers: boolean): ReactNode =>
    items.map((i) => (
      <div key={i.to} className={withDividers && i.divider ? 'mt-3 pt-3 border-t border-line' : undefined}>
        <NavLink to={i.to} end={i.end} className={cls}><i.icon className="w-[18px] h-[18px] shrink-0" /> {t(i.label)}</NavLink>
      </div>
    ))

  return (
    <div className="min-h-screen">
      {/* desktop sidebar */}
      <aside className="hidden lg:flex fixed inset-y-0 start-0 w-64 flex-col bg-navy-900 border-e border-line">
        <div className="h-20 px-5 flex items-center"><Brand /></div>
        <nav className="flex-1 py-2 overflow-y-auto" aria-label="main">{links(side, true)}</nav>
        <div className="p-4 border-t border-line space-y-3">
          <div className="flex items-center gap-3">
            <span className="grid place-items-center w-9 h-9 rounded-full bg-white/10 text-xs font-bold" dir="ltr">{initials}</span>
            <div className="min-w-0">
              <p className="text-sm truncate" dir="auto">{profile.full_name || profile.email}</p>
              <p className="text-xs text-muted">{t(`role_${profile.role}`)}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={toggle} className="btn-ghost flex-1">{t('language')}</button>
            <button onClick={signOut} className="btn-ghost" aria-label={t('signOut')} title={t('signOut')}><LogOut className="w-4 h-4" /></button>
          </div>
        </div>
      </aside>

      {/* mobile / tablet top bar */}
      <header className="lg:hidden border-b border-line bg-navy-900/90">
        <div className="h-16 flex items-center justify-between px-4">
          <Brand />
          <div className="flex items-center gap-2">
            <button onClick={toggle} className="btn-ghost">{t('language')}</button>
            <button onClick={signOut} className="btn-ghost" aria-label={t('signOut')}><LogOut className="w-4 h-4" /></button>
          </div>
        </div>
        <nav className="flex gap-1 px-4 pb-2 overflow-x-auto" aria-label="main">
          {items.map((i) => <NavLink key={i.to} to={i.to} end={i.end} className={pill}><i.icon className="w-4 h-4" /> {t(i.label)}</NavLink>)}
        </nav>
      </header>

      <main className="lg:ps-64">
        <div className="p-4 md:p-8 max-w-6xl mx-auto"><Outlet /></div>
      </main>
    </div>
  )
}
