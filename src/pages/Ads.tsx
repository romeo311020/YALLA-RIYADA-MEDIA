import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Film, Image as ImageIcon, Loader2, Megaphone, Pencil, Plus, Power, Trash2 } from 'lucide-react'
import Modal from '../components/Modal'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { deleteAd, listAds, saveAd, setAdActive, type Ad, type AdInput, type AdKind, type AdScope } from '../services/ads'
import { listMedia, type MediaRow } from '../services/media'

export default function Ads() {
  const { t } = useI18n()
  const { profile } = useAuth()
  const [rows, setRows] = useState<Ad[] | null>(null)
  const [error, setError] = useState(false)
  const [form, setForm] = useState<Ad | 'new' | null>(null)
  const staff = profile?.role === 'ADMIN' || profile?.role === 'EDITOR'

  const load = useCallback(() => { setError(false); return listAds().then(setRows).catch(() => setError(true)) }, [])
  useEffect(() => { if (staff) void load() }, [load, staff])

  if (!staff) return <div className="card p-6 text-center text-muted">{t('err_perm2')}</div>
  if (error) return <div className="card p-6 text-center space-y-3"><p>{t('loadFailed')}</p><button className="btn-ghost mx-auto" onClick={() => void load()}>{t('retry')}</button></div>

  async function toggle(a: Ad) { if (await setAdActive(a.id, !a.is_active)) void load() }
  async function remove(a: Ad) {
    if (!window.confirm(t('adConfirmDelete'))) return
    if (await deleteAd(a.id)) void load()
  }

  return (
    <section className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t('adsTitle')}</h1>
          <p className="text-sm text-muted mt-1 max-w-xl">{t('adsHelp')}</p>
        </div>
        <button className="btn-primary shrink-0" onClick={() => setForm('new')}><Plus className="w-4 h-4" /> {t('newAd')}</button>
      </div>

      {!rows ? <div className="card p-10 grid place-items-center"><Loader2 className="w-6 h-6 animate-spin text-muted" /></div> : rows.length === 0 ? (
        <div className="card p-10 text-center space-y-3 pitch-bg">
          <Megaphone className="w-9 h-9 mx-auto text-lime" />
          <p className="text-muted max-w-sm mx-auto">{t('adsEmpty')}</p>
        </div>
      ) : (
        <ul className="card divide-y divide-line">
          {rows.map((a) => {
            const Icon = a.kind === 'video' ? Film : ImageIcon
            return (
              <li key={a.id} className={`p-4 flex items-center gap-3 ${a.is_active ? '' : 'opacity-60'}`}>
                <span className="grid place-items-center w-10 h-10 rounded-[10px] bg-white/5 shrink-0"><Icon className="w-5 h-5 text-lime" /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold truncate" dir="auto">{a.label}</p>
                  <p className="text-xs text-muted truncate" dir="auto">
                    {a.media_files?.name ?? a.external_url} · {t(`scope_${a.scope}`)}
                    {a.skip_after === null ? '' : ` · ${t('adSkipAfter')} ${a.skip_after}`}
                  </p>
                </div>
                {a.is_default && <span className="text-xs px-2 py-0.5 rounded-md border border-lime/40 bg-lime/10 text-lime">{t('defaultBadge')}</span>}
                {!a.is_active && <span className="text-xs px-2 py-0.5 rounded-md border border-line text-muted">{t('inactiveBadge')}</span>}
                <button className="btn-ghost !px-2" onClick={() => void toggle(a)} aria-label={t('adActive')} title={t('adActive')}><Power className="w-4 h-4" /></button>
                <button className="btn-ghost !px-2" onClick={() => setForm(a)} aria-label={t('edit')} title={t('edit')}><Pencil className="w-4 h-4" /></button>
                <button className="btn-ghost !px-2 text-red-400" onClick={() => void remove(a)} aria-label={t('remove')} title={t('remove')}><Trash2 className="w-4 h-4" /></button>
              </li>
            )
          })}
        </ul>
      )}

      {form && <AdForm ad={form === 'new' ? null : form} onClose={() => setForm(null)} onSaved={() => { setForm(null); void load() }} />}
    </section>
  )
}

function AdForm({ ad, onClose, onSaved }: { ad: Ad | null; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n()
  const [label, setLabel] = useState(ad?.label ?? '')
  const [kind, setKind] = useState<AdKind>(ad?.kind ?? 'video')
  const [source, setSource] = useState<'library' | 'external'>(ad?.external_url && !ad.file_id ? 'external' : 'library')
  const [fileId, setFileId] = useState(ad?.file_id ?? '')
  const [url, setUrl] = useState(ad?.external_url ?? '')
  const [click, setClick] = useState(ad?.click_url ?? '')
  const [skippable, setSkippable] = useState(ad ? ad.skip_after !== null : true)
  const [skipAfter, setSkipAfter] = useState(String(ad?.skip_after ?? 5))
  const [imgSecs, setImgSecs] = useState(String(ad?.image_seconds ?? 6))
  const [scope, setScope] = useState<AdScope>(ad?.scope ?? 'both')
  const [isDefault, setIsDefault] = useState(ad?.is_default ?? false)
  const [active, setActive] = useState(ad?.is_active ?? true)
  const [files, setFiles] = useState<MediaRow[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (source !== 'library') return
    setFiles(null)
    void listMedia({ kind, limit: 300 }).then(setFiles).catch(() => setFiles([]))
  }, [kind, source])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!label.trim()) return setErr(t('adNeedsLabel'))
    if (source === 'library' ? !fileId : !/^https:\/\//i.test(url.trim())) return setErr(t('adNeedsSource'))
    if (click.trim() && !/^https?:\/\//i.test(click.trim())) return setErr(t('adBadClick'))
    const clamp = (v: string, lo: number, hi: number, d: number) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d }
    const input: AdInput = {
      label: label.trim(), kind,
      file_id: source === 'library' ? fileId : null,
      external_url: source === 'external' ? url.trim() : null,
      click_url: click.trim() || null,
      skip_after: skippable ? clamp(skipAfter, 0, 60, 5) : null,
      image_seconds: clamp(imgSecs, 2, 60, 6),
      scope, is_default: isDefault, is_active: active,
    }
    setBusy(true)
    const code = await saveAd(input, ad?.id)
    setBusy(false)
    if (code) return setErr(t(code === 'perm' ? 'err_perm2' : 'err_generic2'))
    onSaved()
  }

  const seg = (on: boolean) => `h-11 flex-1 rounded-[10px] border text-sm transition-colors ${on ? 'border-lime bg-lime/10 text-lime' : 'border-line text-white/70 hover:bg-white/5'}`

  return (
    <Modal title={ad ? t('editAd') : t('newAd')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-sm text-muted" htmlFor="ad-l">{t('adLabel')}</label>
          <input id="ad-l" className="input" maxLength={120} value={label} onChange={(e) => setLabel(e.target.value)} />
        </div>

        <div className="space-y-1.5">
          <span className="text-sm text-muted">{t('adKind')}</span>
          <div className="flex gap-2" role="radiogroup">
            <button type="button" role="radio" aria-checked={kind === 'video'} className={seg(kind === 'video')} onClick={() => { setKind('video'); setFileId('') }}>{t('adVideo')}</button>
            <button type="button" role="radio" aria-checked={kind === 'image'} className={seg(kind === 'image')} onClick={() => { setKind('image'); setFileId('') }}>{t('adImage')}</button>
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-sm text-muted">{t('adSource')}</span>
          <div className="flex gap-2" role="radiogroup">
            <button type="button" role="radio" aria-checked={source === 'library'} className={seg(source === 'library')} onClick={() => setSource('library')}>{t('adFromLibrary')}</button>
            <button type="button" role="radio" aria-checked={source === 'external'} className={seg(source === 'external')} onClick={() => setSource('external')}>{t('adExternal')}</button>
          </div>
          {source === 'library' ? (
            files === null ? <div className="h-11 grid place-items-center"><Loader2 className="w-4 h-4 animate-spin text-muted" /></div>
              : files.length === 0 ? <p className="text-xs text-amber-400">{t('noLibraryFiles')}</p>
                : (
                  <select className="input" value={fileId} onChange={(e) => setFileId(e.target.value)} aria-label={t('adPick')}>
                    <option value="">{t('adPick')}</option>
                    {files.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
                )
          ) : (
            <input className="input" dir="ltr" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} aria-label={t('adUrl')} />
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-sm text-muted" htmlFor="ad-c">{t('adClick')}</label>
          <input id="ad-c" className="input" dir="ltr" placeholder="https://…" value={click} onChange={(e) => setClick(e.target.value)} />
        </div>

        <div className="grid grid-cols-2 gap-3 items-end">
          <label className="flex items-center gap-2 text-sm cursor-pointer h-11">
            <input type="checkbox" className="w-4 h-4 accent-[#B8FF3B]" checked={skippable} onChange={(e) => setSkippable(e.target.checked)} /> {t('adSkippable')}
          </label>
          {skippable && (
            <div className="space-y-1.5">
              <label className="text-xs text-muted" htmlFor="ad-s">{t('adSkipAfter')}</label>
              <input id="ad-s" type="number" min={0} max={60} dir="ltr" className="input" value={skipAfter} onChange={(e) => setSkipAfter(e.target.value)} />
            </div>
          )}
        </div>
        {kind === 'image' && (
          <div className="space-y-1.5">
            <label className="text-sm text-muted" htmlFor="ad-i">{t('adImageSecs')}</label>
            <input id="ad-i" type="number" min={2} max={60} dir="ltr" className="input" value={imgSecs} onChange={(e) => setImgSecs(e.target.value)} />
          </div>
        )}

        <div className="space-y-1.5">
          <label className="text-sm text-muted" htmlFor="ad-sc">{t('adScope')}</label>
          <select id="ad-sc" className="input" value={scope} onChange={(e) => setScope(e.target.value as AdScope)}>
            <option value="both">{t('scope_both')}</option><option value="video">{t('scope_video')}</option><option value="live">{t('scope_live')}</option>
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" className="w-4 h-4 accent-[#B8FF3B]" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} /> {t('adDefault')}</label>
          <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" className="w-4 h-4 accent-[#B8FF3B]" checked={active} onChange={(e) => setActive(e.target.checked)} /> {t('adActive')}</label>
        </div>

        {err && <p role="alert" className="text-sm text-red-400">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy && <Loader2 className="w-4 h-4 animate-spin" />}{t('save')}</button>
      </form>
    </Modal>
  )
}
