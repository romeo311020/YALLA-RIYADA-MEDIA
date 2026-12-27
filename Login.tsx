import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { Loader2, ShieldCheck } from 'lucide-react'
import Brand from '../components/Brand'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { isSupabaseConfigured } from '../services/supabase'

export default function Login() {
  const { session, signIn } = useAuth()
  const { t, toggle } = useI18n()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (session) return <Navigate to="/" replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError(t('invalidEmail'))
    if (password.length < 8) return setError(t('shortPassword'))
    setBusy(true)
    const err = await signIn(email.trim(), password)
    setBusy(false)
    if (err) setError(err === 'not_configured' ? t('notConfigured') : t('loginFailed'))
  }

  return (
    <main className="min-h-screen grid place-items-center px-4 pitch-bg">
      <div className="w-full max-w-sm">
        <div className="flex justify-between items-center mb-8">
          <Brand />
          <button type="button" onClick={toggle} className="btn-ghost">{t('language')}</button>
        </div>

        <ul className="mb-4 space-y-1 text-xs text-lime/80" aria-hidden="true" dir="auto">
          {['boot1', 'boot2', 'boot3'].map((k, i) => <li key={k} className="boot-line" style={{ animationDelay: `${i * 450}ms` }}>{t(k)}</li>)}
        </ul>

        <form onSubmit={onSubmit} className="card p-6 space-y-4" noValidate>
          <h1 className="text-xl font-bold">{t('signIn')}</h1>

          {!isSupabaseConfigured && (
            <p role="alert" className="text-sm rounded-lg border border-lime/30 bg-lime/10 text-lime px-3 py-2">
              {t('notConfigured')}
            </p>
          )}

          <label className="block space-y-1.5">
            <span className="text-sm text-muted">{t('email')}</span>
            <input className="input" type="email" autoComplete="email" dir="ltr"
              value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm text-muted">{t('password')}</span>
            <input className="input" type="password" autoComplete="current-password" dir="ltr"
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>

          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

          <button className="btn-primary w-full" disabled={busy}>
            {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> {t('signingIn')}</> : t('signIn')}
          </button>
          <p className="flex items-center gap-2 text-xs text-muted">
            <ShieldCheck className="w-4 h-4 shrink-0" /> {t('noPublicSignup')}
          </p>
        </form>
      </div>
    </main>
  )
}
