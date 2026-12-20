import { useCallback, useEffect, useState } from 'react'
import { Archive, FileText, Film, Globe, Image as ImageIcon, Link2, Loader2, Lock, Music, Play, Search } from 'lucide-react'
import CopyButton from '../components/CopyButton'
import BrandPlayer from '../components/player/BrandPlayer'
import LinkDialog from '../components/LinkDialog'
import Modal from '../components/Modal'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { DEFAULT_BRAND, loadBrand, type Brand } from '../services/brand'
import { canMakePublic, listMedia, makePublic, previewUrl, publicFileUrl, type MediaRow } from '../services/media'
import { formatBytes } from '../utils/files'

const ICON = { image: ImageIcon, video: Film, audio: Music, document: FileText, archive: Archive }
const KINDS = ['image', 'video', 'audio', 'document', 'archive']

export default function Library() {
  const { t } = useI18n()
  const { profile } = useAuth()
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const [rows, setRows] = useState<MediaRow[] | null>(null)
  const [error, setError] = useState(false)
  const [brand, setBrand] = useState<Brand>(DEFAULT_BRAND)
  const [view, setView] = useState<{ row: MediaRow; url: string } | null>(null)
  const [share, setShare] = useState<MediaRow | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const staff = profile?.role === 'ADMIN' || profile?.role === 'EDITOR'

  useEffect(() => { void loadBrand().then(setBrand).catch(() => undefined) }, [])
  const load = useCallback(() => {
    setError(false)
    return listMedia({ q, kind }).then(setRows).catch(() => setError(true))
  }, [q, kind])
  useEffect(() => { const id = window.setTimeout(() => void load(), 250); return () => window.clearTimeout(id) }, [load])

  async function open(row: MediaRow) {
    const url = await previewUrl(row)
    if (url) setView({ row, url })
  }

  async function toPublic(r: MediaRow) {
    setBusyId(r.id); setNote(null)
    const err = await makePublic(r.id)
    setBusyId(null)
    if (err) setNote(`${t('err_makePublic')} (${err})`)
    else void load()
  }

  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold">{t('libTitle')}</h1>
      {note && <p role="alert" className="text-sm text-red-400">{note}</p>}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3 text-muted" />
          <input className="input ps-9" placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('search')} />
        </div>
        <div className="flex gap-1.5 overflow-x-auto">
          {['', ...KINDS].map((k) => (
            <button key={k} type="button" onClick={() => setKind(k)} aria-pressed={kind === k}
              className={`h-11 px-3 rounded-lg border text-sm whitespace-nowrap ${kind === k ? 'border-lime bg-lime/10 text-lime' : 'border-line text-white/70 hover:bg-white/5'}`}>
              {k ? t(`kind_${k}`) : t('all')}
            </button>
          ))}
        </div>
      </div>

      {error ? <div className="card p-6 text-center">{t('loadFailed')}</div>
        : !rows ? <div className="card p-6 text-center text-muted">{t('loading')}</div>
        : rows.length === 0 ? <div className="card p-6 text-center text-muted">{t('libEmpty')}</div>
        : (
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {rows.map((r) => {
              const Icon = ICON[r.kind] ?? FileText
              const playable = r.kind === 'video' || r.kind === 'audio' || r.kind === 'image'
              return (
                <li key={r.id} className="card p-4 flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <span className="grid place-items-center w-10 h-10 rounded-lg bg-lime/10 text-lime shrink-0"><Icon className="w-5 h-5" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate" dir="auto" title={r.name}>{r.name}</p>
                      <p className="text-xs text-muted flex items-center gap-1.5" dir="ltr">
                        {formatBytes(r.size_bytes)}
                        {r.visibility === 'private' && <Lock className="w-3 h-3" aria-label={t('vis_private')} />}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 mt-auto">
                    <div className="flex gap-2">
                      {playable && <button type="button" className="btn-ghost flex-1" onClick={() => void open(r)}><Play className="w-4 h-4" /> {t('preview')}</button>}
                      <button type="button" className="btn-primary !h-9 flex-1" onClick={() => setShare(r)}><Link2 className="w-4 h-4" /> {t('share')}</button>
                    </div>
                    {publicFileUrl(r) && <CopyButton text={publicFileUrl(r) ?? ''} label={t('copyDirect')} className="btn-ghost w-full" />}
                    {staff && r.visibility === 'private' && canMakePublic(r) && (
                      <button type="button" className="btn-ghost w-full" disabled={busyId === r.id} onClick={() => void toPublic(r)}>
                        {busyId === r.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />} {t('makePublic')}
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}

      {view && (
        <Modal title={view.row.name} wide onClose={() => setView(null)}>
          {view.row.kind === 'image'
            ? <img src={view.url} alt={view.row.name} className="w-full rounded-lg" />
            : <BrandPlayer src={view.url} kind={view.row.kind === 'audio' ? 'audio' : 'video'} brand={brand} title={view.row.name} downloadUrl={view.url} />}
        </Modal>
      )}
      {share && <LinkDialog fileId={share.id} fileName={share.name} directUrl={publicFileUrl(share)} onClose={() => setShare(null)} onSaved={() => undefined} />}
    </section>
  )
}
