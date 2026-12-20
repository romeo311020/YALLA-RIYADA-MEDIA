import { useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { AlertTriangle, Clock, Eye, Loader2, Lock, ShieldOff, FileQuestion, Download } from 'lucide-react'
import BrandPlayer from '../components/player/BrandPlayer'
import PublicShell from '../components/player/PublicShell'
import { useI18n } from '../contexts/I18nContext'
import { DEFAULT_BRAND, loadBrand, type Brand } from '../services/brand'
import { resolveShare, type Resolved } from '../services/shares'

const MSG: Record<string, { icon: typeof Lock; key: string }> = {
  not_found: { icon: FileQuestion, key: 'pub_notFound' }, disabled: { icon: ShieldOff, key: 'pub_disabled' },
  expired: { icon: Clock, key: 'pub_expired' }, limit: { icon: Eye, key: 'pub_limit' },
  locked: { icon: Lock, key: 'pub_locked' }, error: { icon: AlertTriangle, key: 'pub_error' },
}

export default function PublicShare({ embed = false }: { embed?: boolean }) {
  const { slug = '' } = useParams()
  const { t } = useI18n()
  const [brand, setBrand] = useState<Brand>(DEFAULT_BRAND)
  const [res, setRes] = useState<Resolved | null>(null)
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { void loadBrand().then(setBrand).catch(() => undefined) }, [])
  useEffect(() => {
    let off = false
    void resolveShare(slug, '').then((r) => { if (!off) setRes(r) })
    return () => { off = true }
  }, [slug])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!pw) return
    setBusy(true)
    setRes(await resolveShare(slug, pw))
    setBusy(false)
  }

  let body
  if (!res) {
    body = <div className="grid place-items-center py-24 text-muted"><Loader2 className="w-7 h-7 animate-spin" /></div>
  } else if (res.status === 'ok') {
    const kind = res.kind === 'audio' ? 'audio' : res.kind === 'video' ? 'video' : null
    body = kind ? (
      <div className="w-full space-y-3">
        <BrandPlayer src={res.url} kind={kind} brand={brand} showLogo={res.show_logo} title={embed ? res.title : undefined} downloadUrl={res.download_url} />
        {!embed && <h1 className="text-xl font-bold" dir="auto">{res.title}</h1>}
      </div>
    ) : res.kind === 'image' ? (
      <div className="relative w-full space-y-3">
        <img src={res.url} alt={res.title} className="w-full rounded-card border border-line" />
        {!embed && <h1 className="text-xl font-bold" dir="auto">{res.title}</h1>}
        {res.download_url && <a className="btn-primary w-fit" href={res.download_url}><Download className="w-4 h-4" /> {t('pl_download')}</a>}
      </div>
    ) : (
      <div className="card p-8 text-center space-y-4">
        <h1 className="text-xl font-bold" dir="auto">{res.title}</h1>
        {res.download_url
          ? <a className="btn-primary mx-auto w-fit" href={res.download_url}><Download className="w-4 h-4" /> {t('pl_download')}</a>
          : <a className="btn-primary mx-auto w-fit" href={res.url} target="_blank" rel="noopener noreferrer">{t('pub_open')}</a>}
      </div>
    )
  } else if (res.status === 'password_required' || res.status === 'wrong_password') {
    body = (
      <form onSubmit={submit} className="card p-6 max-w-sm mx-auto space-y-4 text-center">
        <Lock className="w-8 h-8 mx-auto text-lime" />
        <h1 className="font-bold">{t('pub_protected')}</h1>
        <input type="password" className="input" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} placeholder={t('password')} aria-label={t('password')} />
        {res.status === 'wrong_password' && <p role="alert" className="text-sm text-red-400">{t('pub_wrongPw')}</p>}
        <button className="btn-primary w-full" disabled={busy || !pw}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : t('pub_unlock')}</button>
      </form>
    )
  } else {
    const m = MSG[res.status] ?? MSG.error
    body = (
      <div className="card p-8 max-w-sm mx-auto text-center space-y-3">
        <m.icon className="w-9 h-9 mx-auto text-amber-400" />
        <p>{t(m.key)}</p>
        {'reason' in res && res.reason && <p className="text-xs text-muted" dir="ltr">{res.reason}</p>}
      </div>
    )
  }
  return <PublicShell brand={brand} embed={embed}>{body}</PublicShell>
}
