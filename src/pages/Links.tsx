import { useCallback, useEffect, useMemo, useState } from 'react'
import { ExternalLink, KeyRound, Pencil, Power, RotateCcw, Search, Trash2 } from 'lucide-react'
import CopyButton from '../components/CopyButton'
import LinkDialog from '../components/LinkDialog'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { deleteShare, embedCode, listShares, shareStatus, shareUrl, updateShare, type ShareLink } from '../services/shares'

const TONE = { active: 'text-lime border-lime/40 bg-lime/10', disabled: 'text-muted border-line', expired: 'text-red-400 border-red-400/40 bg-red-400/10', limit: 'text-amber-400 border-amber-400/40 bg-amber-400/10' }

export default function Links() {
  const { t, lang } = useI18n()
  const { profile } = useAuth()
  const [rows, setRows] = useState<ShareLink[] | null>(null)
  const [error, setError] = useState(false)
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<ShareLink | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const staff = profile?.role === 'ADMIN' || profile?.role === 'EDITOR'

  const load = useCallback(() => { setError(false); return listShares().then(setRows).catch(() => setError(true)) }, [])
  useEffect(() => { void load() }, [load])

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (rows ?? []).filter((r) => !s || (r.title ?? '').toLowerCase().includes(s) || (r.media_files?.name ?? '').toLowerCase().includes(s) || r.slug.toLowerCase().includes(s))
  }, [rows, q])

  const fmt = (iso: string) => new Date(iso).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })

  async function act(p: Promise<string | null | boolean>) {
    const r = await p
    setMsg(r === null || r === true ? null : t('err_generic2'))
    void load()
  }

  if (!staff) return <div className="card p-6 text-center text-muted">{t('err_perm2')}</div>

  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold">{t('linksTitle')}</h1>
      <div className="relative">
        <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3 text-muted" />
        <input className="input ps-9" placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('search')} />
      </div>
      {msg && <p role="alert" className="text-sm text-red-400">{msg}</p>}

      {error ? <div className="card p-6 text-center">{t('loadFailed')}</div>
        : !rows ? <div className="card p-6 text-center text-muted">{t('loading')}</div>
        : shown.length === 0 ? <div className="card p-6 text-center text-muted">{t('linksEmpty')}</div>
        : (
          <ul className="space-y-3">
            {shown.map((l) => {
              const st = shareStatus(l)
              return (
                <li key={l.id} className="card p-4 space-y-3">
                  <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium truncate" dir="auto">{l.title || l.media_files?.name || '—'}</p>
                      <p className="text-xs text-muted truncate" dir="auto">{l.media_files?.name}</p>
                    </div>
                    <span className={`text-xs border rounded-md px-2 py-1 ${TONE[st]}`}>{t(`ls_${st}`)}</span>
                    {l.has_password && <span className="text-xs text-muted inline-flex items-center gap-1" title={t('hasPw')}><KeyRound className="w-3.5 h-3.5" />{t('hasPw')}</span>}
                  </div>
                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted">
                    <span>{t('viewsCol')}: <b className="text-white" dir="ltr">{l.view_count}{l.max_views ? ` / ${l.max_views}` : ''}</b></span>
                    <span>{t('expiresCol')}: <b className="text-white">{l.expires_at ? fmt(l.expires_at) : t('never')}</b></span>
                    <span dir="ltr" className="font-mono">/s/{l.slug}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <CopyButton text={shareUrl(l.slug)} label={t('copy')} />
                    <CopyButton text={() => embedCode(`/s/${l.slug}`)} label={t('copyEmbed')} />
                    <a className="btn-ghost" href={shareUrl(l.slug)} target="_blank" rel="noopener noreferrer"><ExternalLink className="w-4 h-4" /><span className="hidden sm:inline">{t('open')}</span></a>
                    <button type="button" className="btn-ghost" onClick={() => setEdit(l)}><Pencil className="w-4 h-4" /><span className="hidden sm:inline">{t('edit')}</span></button>
                    <button type="button" className="btn-ghost" onClick={() => void act(updateShare(l.id, { is_active: !l.is_active }))}>
                      <Power className="w-4 h-4" /><span className="hidden sm:inline">{l.is_active ? t('disable') : t('enable')}</span>
                    </button>
                    {l.view_count > 0 && (
                      <button type="button" className="btn-ghost" onClick={() => void act(updateShare(l.id, { reset_views: true }))}>
                        <RotateCcw className="w-4 h-4" /><span className="hidden sm:inline">{t('resetViews')}</span>
                      </button>
                    )}
                    <button type="button" className="btn-ghost text-red-400 ms-auto" onClick={() => { if (window.confirm(t('confirmDelete'))) void act(deleteShare(l.id)) }}>
                      <Trash2 className="w-4 h-4" /><span className="hidden sm:inline">{t('remove')}</span>
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      {edit && <LinkDialog link={edit} onClose={() => setEdit(null)} onSaved={() => void load()} />}
    </section>
  )
}
