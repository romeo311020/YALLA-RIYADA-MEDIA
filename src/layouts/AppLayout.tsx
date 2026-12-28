import { useEffect, useState } from 'react'
import { NavLink, Navigate, Outlet } from 'react-router-dom'
import {
  Film, LayoutDashboard, Link2, LogOut, Megaphone, MoreHorizontal, Palette, Radio, ShieldCheck, UploadCloud, X, type LucideIcon,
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
  { to: '/shield', icon: ShieldCheck, label: 'navShield', staff: true },
  { to: '/ads', icon: Megaphone, label: 'navAds', staff: true },
  { to: '/brand', icon: Palette, label: 'navBrand', admin: true, divider: true },
]

const side = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 h-10 px-4 text-sm border-s-2 transition-colors ${
    isActive ? 'border-lime text-lime bg-lime/10 font-semibold' : 'border-transparent text-white/65 hover:text-white hover:bg-white/[0.04]'
  }`

export default function AppLayout() {
  const { session, profile, loading, signOut } = useAuth()
  const { t, toggle } = useI18n()
  const [more, setMore] = useState(false)

  useEffect(() => {
    if (!more) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setMore(false) }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [more])

  if (loading) return <div className="min-h-screen grid place-items-center text-muted cursor">{t('loading')}</div>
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

  // phone: four main tabs + "More"
  const preferred = ['/', '/library', '/upload', canStaff ? '/streams' : '/links']
  const tabs = preferred.map((to) => items.find((i) => i.to === to)).filter((i): i is Item => Boolean(i))
  const rest = items.filter((i) => !tabs.includes(i))

  const tabCls = ({ isActive }: { isActive: boolean }) =>
    `relative flex flex-col items-center justify-center gap-1 min-h-14 text-[11px] transition-colors ${isActive ? 'text-lime' : 'text-white/60'}`

  return (
    <div className="min-h-screen">
      {/* desktop sidebar */}
      <aside className="hidden lg:flex fixed inset-y-0 start-0 w-64 flex-col bg-[#050b12]/95 border-e border-lime/10 shadow-[12px_0_50px_rgba(0,0,0,.28)] backdrop-blur-xl">
        <div className="h-20 px-5 flex items-center border-b border-lime/10 relative"><Brand /><span className="absolute bottom-2 start-5 text-[9px] font-mono tracking-[.2em] text-lime/45">SYSTEM // MEDIA CORE</span></div>
        <nav className="flex-1 py-2 overflow-y-auto" aria-label="main">
          {items.map((i) => (
            <div key={i.to} className={i.divider ? 'mt-3 pt-3 border-t border-line' : undefined}>
              <NavLink to={i.to} end={i.end} className={side}><i.icon className="w-[18px] h-[18px] shrink-0" /> {t(i.label)}</NavLink>
            </div>
          ))}
        </nav>
        <div className="p-4 border-t border-line space-y-3">
          <div className="flex items-center gap-3">
            <span className="grid place-items-center w-9 h-9 rounded-md bg-lime/10 border border-lime/30 text-xs font-bold text-lime" dir="ltr">{initials}</span>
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

      {/* phone top bar */}
      <header className="lg:hidden sticky top-0 z-30 border-b border-lime/15 bg-[#050b12]/95 backdrop-blur-xl shadow-lg shadow-black/20" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="h-14 flex items-center px-4"><Brand /></div>
      </header>

      <main className="lg:ps-64">
        <div className="p-4 md:p-8 pb-28 lg:pb-8 max-w-6xl mx-auto"><Outlet /></div>
      </main>

      {/* phone bottom tab bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-5 bg-[#050b12]/95 backdrop-blur-xl border-t border-lime/15 shadow-[0_-12px_40px_rgba(0,0,0,.35)]" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} aria-label="tabs">
        {tabs.map((i) => (
          <NavLink key={i.to} to={i.to} end={i.end} className={tabCls}>
            {({ isActive }) => (
              <>
                {isActive && <span className="absolute top-0 inset-x-5 h-0.5 bg-lime" />}
                <i.icon className="w-5 h-5" />
                <span className="truncate max-w-full px-1">{t(i.label)}</span>
              </>
            )}
          </NavLink>
        ))}
        <button type="button" onClick={() => setMore(true)} className="flex flex-col items-center justify-center gap-1 min-h-14 text-[11px] text-white/60" aria-haspopup="dialog">
          <MoreHorizontal className="w-5 h-5" /> {t('navMore')}
        </button>
      </nav>

      {more && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/70 grid items-end" onMouseDown={(e) => { if (e.target === e.currentTarget) setMore(false) }}>
          <div role="dialog" aria-modal="true" aria-label={t('navMore')} className="card !rounded-b-none p-4 space-y-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1rem)' }}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <span className="grid place-items-center w-9 h-9 rounded-md bg-lime/10 border border-lime/30 text-xs font-bold text-lime" dir="ltr">{initials}</span>
                <div className="min-w-0">
                  <p className="text-sm truncate" dir="auto">{profile.full_name || profile.email}</p>
                  <p className="text-xs text-muted">{t(`role_${profile.role}`)}</p>
                </div>
              </div>
              <button type="button" className="btn-ghost !h-9 !px-2" onClick={() => setMore(false)} aria-label={t('close')}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid gap-1">
              {rest.map((i) => (
                <NavLink key={i.to} to={i.to} end={i.end} onClick={() => setMore(false)}
                  className={({ isActive }) => `flex items-center gap-3 h-12 px-3 rounded-md text-sm ${isActive ? 'bg-lime/10 text-lime' : 'text-white/80 hover:bg-white/5'}`}>
                  <i.icon className="w-5 h-5" /> {t(i.label)}
                </NavLink>
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              <button onClick={toggle} className="btn-ghost flex-1 !h-11">{t('language')}</button>
              <button onClick={signOut} className="btn-ghost flex-1 !h-11"><LogOut className="w-4 h-4" /> {t('signOut')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
