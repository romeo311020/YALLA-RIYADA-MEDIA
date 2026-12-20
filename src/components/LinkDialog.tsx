import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import Modal from './Modal'
import CopyButton from './CopyButton'
import { useI18n } from '../contexts/I18nContext'
import { createShare, embedCode, shareUrl, updateShare, type ShareInput, type ShareLink } from '../services/shares'

type Preset = 'none' | '1h' | '24h' | '7d' | '30d' | 'custom'
const HOURS: Record<string, number> = { '1h': 1, '24h': 24, '7d': 168, '30d': 720 }

const toLocalInput = (iso: string) => {
  const d = new Date(iso)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

/** Create (fileId given) or edit (link given) a share link. */
export default function LinkDialog({ fileId, fileName, link, onClose, onSaved }: {
  fileId?: string; fileName?: string; link?: ShareLink; onClose: () => void; onSaved: () => void
}) {
  const { t } = useI18n()
  const [title, setTitle] = useState(link?.title ?? '')
  const [password, setPassword] = useState('')
  const [clearPw, setClearPw] = useState(false)
  const [preset, setPreset] = useState<Preset>(link?.expires_at ? 'custom' : 'none')
  const [custom, setCustom] = useState(link?.expires_at ? toLocalInput(link.expires_at) : '')
  const [maxViews, setMaxViews] = useState(link?.max_views ? String(link.max_views) : '')
  const [download, setDownload] = useState(link?.allow_download ?? false)
  const [logo, setLogo] = useState(link?.show_logo ?? true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [slug, setSlug] = useState<string | null>(null)

  function expiresAt(): string | null {
    if (preset === 'none') return null
    if (preset === 'custom') return custom ? new Date(custom).toISOString() : null
    return new Date(Date.now() + HOURS[preset] * 3600_000).toISOString()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    const mv = maxViews.trim() ? Math.max(1, Math.floor(Number(maxViews))) : null
    if (maxViews.trim() && !Number.isFinite(mv)) return
    if (password && password.length < 4) return setErr(t('err_shortPw'))
    setBusy(true)
    const input: ShareInput = { title: title.trim(), password, expires_at: expiresAt(), max_views: mv, allow_download: download, show_logo: logo }
    if (link) {
      const code = await updateShare(link.id, {
        title: input.title || null, expires_at: input.expires_at, max_views: input.max_views,
        allow_download: download, show_logo: logo,
      }, { password, clearPassword: clearPw })
      setBusy(false)
      if (code) return setErr(t(code === 'shortPw' ? 'err_shortPw' : code === 'perm' ? 'err_perm2' : 'err_generic2'))
      onSaved(); onClose()
    } else if (fileId) {
      const r = await createShare(fileId, input)
      setBusy(false)
      if (r.error || !r.slug) return setErr(t(r.error === 'shortPw' ? 'err_shortPw' : r.error === 'perm' ? 'err_perm2' : 'err_generic2'))
      setSlug(r.slug); onSaved()
    }
  }

  if (slug) {
    const url = shareUrl(slug)
    return (
      <Modal title={t('linkReady')} onClose={onClose}>
        <div className="space-y-4">
          <div className="flex gap-2">
            <input readOnly dir="ltr" className="input" value={url} onFocus={(e) => e.currentTarget.select()} />
            <CopyButton text={url} label={t('copy')} className="btn-primary shrink-0 !h-11" />
          </div>
          <div className="space-y-1.5">
            <p className="text-sm text-muted">{t('embedCode')}</p>
            <textarea readOnly dir="ltr" rows={3} className="input !h-auto py-2 font-mono text-xs" value={embedCode(`/s/${slug}`)} onFocus={(e) => e.currentTarget.select()} />
            <CopyButton text={() => embedCode(`/s/${slug}`)} label={t('copyEmbed')} />
          </div>
          <button type="button" className="btn-ghost ms-auto" onClick={onClose}>{t('done')}</button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title={link ? t('edit') : t('newLink')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-muted truncate" dir="auto">{fileName ?? link?.media_files?.name}</p>
        <div className="space-y-1.5">
          <label className="text-sm text-muted" htmlFor="lt">{t('linkTitle')}</label>
          <input id="lt" className="input" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm text-muted" htmlFor="lp">{t('passwordOpt')}</label>
          <input id="lp" type="password" autoComplete="new-password" className="input" maxLength={100} value={password}
            disabled={clearPw} placeholder={link?.has_password ? t('keepPw') : ''} onChange={(e) => setPassword(e.target.value)} />
          {link?.has_password && (
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" className="w-4 h-4 accent-[#B8FF3B]" checked={clearPw} onChange={(e) => setClearPw(e.target.checked)} /> {t('removePw')}
            </label>
          )}
        </div>
        <div className="space-y-1.5">
          <span className="text-sm text-muted">{t('expiry')}</span>
          <div className="flex flex-wrap gap-2">
            {(['none', '1h', '24h', '7d', '30d', 'custom'] as Preset[]).map((p) => (
              <button key={p} type="button" onClick={() => setPreset(p)} aria-pressed={preset === p}
                className={`h-9 px-3 rounded-lg border text-sm ${preset === p ? 'border-lime bg-lime/10 text-lime' : 'border-line text-white/70 hover:bg-white/5'}`}>
                {t(`exp_${p}`)}
              </button>
            ))}
          </div>
          {preset === 'custom' && <input type="datetime-local" dir="ltr" className="input" value={custom} onChange={(e) => setCustom(e.target.value)} />}
        </div>
        <div className="space-y-1.5">
          <label className="text-sm text-muted" htmlFor="lm">{t('maxViews')}</label>
          <input id="lm" type="number" min={1} dir="ltr" className="input" value={maxViews} onChange={(e) => setMaxViews(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" className="w-4 h-4 accent-[#B8FF3B]" checked={download} onChange={(e) => setDownload(e.target.checked)} /> {t('allowDownload')}</label>
          <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" className="w-4 h-4 accent-[#B8FF3B]" checked={logo} onChange={(e) => setLogo(e.target.checked)} /> {t('showLogo')}</label>
        </div>
        {err && <p role="alert" className="text-sm text-red-400">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy && <Loader2 className="w-4 h-4 animate-spin" />}{link ? t('save') : t('createLink')}</button>
      </form>
    </Modal>
  )
}
