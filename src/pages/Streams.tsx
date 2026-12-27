import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ExternalLink, Loader2, Pencil, Plus, Radio, Square, Trash2 } from 'lucide-react'
import CopyButton from '../components/CopyButton'
import Modal from '../components/Modal'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import {
  createStream, deleteStream, guessSourceType, listStreams, updateStream, youtubeId, type LiveStream, type SourceType, type LiveServer,
} from '../services/live'
import { embedCode, liveUrl } from '../services/shares'
import { listAds, type Ad } from '../services/ads'

const TONE = { scheduled: 'text-amber-400 border-amber-400/40 bg-amber-400/10', live: 'text-red-400 border-red-400/40 bg-red-400/10', ended: 'text-muted border-line' }

const toLocalInput = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

function StreamForm({ stream, onClose, onSaved }: { stream?: LiveStream; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n()
  const [title, setTitle] = useState(stream?.title ?? '')
  const [description, setDescription] = useState(stream?.description ?? '')
  const [poster, setPoster] = useState(stream?.poster_url ?? '')
  const [type, setType] = useState<SourceType>(stream?.source_type ?? 'hls')
  const [url, setUrl] = useState(stream?.source_url ?? '')
  const [extra, setExtra] = useState<LiveServer[]>(stream?.servers ?? [])
  const [block, setBlock] = useState(stream?.block_popups ?? true)
  const [when, setWhen] = useState(toLocalInput(stream?.scheduled_at ?? null))
  const [logo, setLogo] = useState(stream?.show_logo ?? true)
  const [ads, setAds] = useState<Ad[]>([])
  const [adSel, setAdSel] = useState(stream?.ad_off ? 'off' : stream?.ad_id ?? '')
  useEffect(() => { void listAds().then(setAds).catch(() => setAds([])) }, [])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    const u = url.trim()
    if (!/^https:\/\//i.test(u) || (type === 'youtube' && !youtubeId(u))) return setErr(t('err_url'))
    const cleanExtra: LiveServer[] = []
    for (const x of extra) {
      const xu = x.source_url.trim()
      if (!xu && !x.label.trim()) continue
      if (!/^https:\/\//i.test(xu) || (x.source_type === 'youtube' && !youtubeId(xu))) return setErr(t('err_url'))
      cleanExtra.push({ label: x.label.trim().slice(0, 30), source_type: x.source_type, source_url: xu })
    }
    // only touch the "servers" column when needed, so saving still works before the newest migration is applied
    const withServers = stream ? cleanExtra.length > 0 || (stream.servers?.length ?? 0) > 0 : cleanExtra.length > 0
    setBusy(true)
    const body = {
      ...(withServers ? { servers: cleanExtra } : {}),
      // only sent when it differs from the default, so saving works before the newest migration is applied
      ...((stream ? stream.block_popups !== undefined || !block : !block) ? { block_popups: block } : {}),
      title: title.trim(), description: description.trim() || null, poster_url: poster.trim() || null, source_type: type, source_url: u,
      scheduled_at: when ? new Date(when).toISOString() : null, show_logo: logo,
      ad_id: adSel && adSel !== 'off' ? adSel : null, ad_off: adSel === 'off',
    }
    const code = stream ? await updateStream(stream.id, body) : await createStream(body)
    setBusy(false)
    if (code) return setErr(code === 'url' ? t('err_url') : t('err_generic2'))
    onSaved(); onClose()
  }

  return (
    <Modal title={stream ? t('edit') : t('newStream')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="st" className="text-sm text-muted">{t('streamTitle')}</label>
          <input id="st" required className="input" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="sd" className="text-sm text-muted">{t('streamDesc')}</label>
          <textarea id="sd" rows={2} className="input !h-auto py-2" maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="sp" className="text-sm text-muted">صورة غلاف البث (اختياري)</label>
          <input id="sp" dir="ltr" className="input" type="url" placeholder="https://example.com/poster.jpg" value={poster} onChange={(e) => setPoster(e.target.value)} />
          {poster && <img src={poster} alt="معاينة الغلاف" className="w-full max-h-40 object-cover rounded-lg border border-line" onError={(e) => { e.currentTarget.style.display = 'none' }} />}
          <p className="text-xs text-muted">يظهر كصورة انتظار داخل المشغل الخاص عند دعم المصدر لذلك.</p>
        </div>
        <div className="space-y-1.5">
          <span className="text-sm text-muted">{t('sourceType')}</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="radiogroup">
            {(['hls', 'file', 'youtube', 'iframe'] as SourceType[]).map((s) => (
              <button key={s} type="button" role="radio" aria-checked={type === s} onClick={() => setType(s)}
                className={`min-h-11 rounded-lg border px-1 text-xs sm:text-sm ${type === s ? 'border-lime bg-lime/10 text-lime' : 'border-line text-white/70 hover:bg-white/5'}`}>
                {t(`src_${s}`)}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="su" className="text-sm text-muted">{t('sourceUrl')}</label>
          <input id="su" required dir="ltr" className="input" placeholder={type === 'hls' ? 'https://…/live/index.m3u8' : type === 'file' ? 'https://…/video.mp4' : type === 'youtube' ? 'https://youtube.com/watch?v=…' : 'https://…/player.php?match=…'} value={url}
            onChange={(e) => { const v = e.target.value; setUrl(v); if (/^https:\/\//i.test(v.trim())) setType(guessSourceType(v.trim())) }} />
          {(type === 'iframe' || type === 'youtube') && <p className="text-xs text-muted">{t(type === 'youtube' ? 'youtubeHint' : 'iframeHint')}</p>}
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted">{t('serversTitle')}</span>
            {extra.length < 5 && (
              <button type="button" className="btn-ghost !h-8" onClick={() => setExtra([...extra, { label: '', source_type: 'iframe', source_url: '' }])}>
                <Plus className="w-4 h-4" /> {t('addServer')}
              </button>
            )}
          </div>
          <p className="text-xs text-muted">{t('serversHelp')}</p>
          {extra.map((x, i) => (
            <div key={i} className="rounded-[10px] border border-line p-3 space-y-2">
              <div className="flex gap-2">
                <input className="input" maxLength={30} placeholder={`${t('serverWord')} ${i + 2}`} aria-label={t('serverLabel')} value={x.label}
                  onChange={(e) => setExtra(extra.map((r, k) => (k === i ? { ...r, label: e.target.value } : r)))} />
                <select className="input !w-auto shrink-0" aria-label={t('sourceType')} value={x.source_type}
                  onChange={(e) => setExtra(extra.map((r, k) => (k === i ? { ...r, source_type: e.target.value as SourceType } : r)))}>
                  {(['hls', 'file', 'youtube', 'iframe'] as SourceType[]).map((s) => <option key={s} value={s}>{t(`src_${s}`)}</option>)}
                </select>
                <button type="button" className="btn-ghost !h-11 !px-3 text-red-400" onClick={() => setExtra(extra.filter((_, k) => k !== i))}
                  aria-label={t('removeServer')} title={t('removeServer')}><Trash2 className="w-4 h-4" /></button>
              </div>
              <input dir="ltr" className="input" placeholder="https://…" value={x.source_url}
                onChange={(e) => {
                  const v = e.target.value
                  setExtra(extra.map((r, k) => (k === i ? { ...r, source_url: v, source_type: /^https:\/\//i.test(v.trim()) ? guessSourceType(v.trim()) : r.source_type } : r)))
                }} />
            </div>
          ))}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="sw" className="text-sm text-muted">{t('scheduledAt')}</label>
          <input id="sw" type="datetime-local" dir="ltr" className="input" value={when} onChange={(e) => setWhen(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" className="w-4 h-4 accent-[#B8FF3B]" checked={logo} onChange={(e) => setLogo(e.target.checked)} /> {t('showLogo')}</label>
        <div className="space-y-1">
          <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" className="w-4 h-4 accent-[#B8FF3B]" checked={block} onChange={(e) => setBlock(e.target.checked)} /> {t('blockPopups')}</label>
          <p className="text-xs text-muted">{t('blockPopupsHint')}</p>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm text-muted" htmlFor="st-ad">{t('adSelect')}</label>
          <select id="st-ad" className="input" value={adSel} onChange={(e) => setAdSel(e.target.value)}>
            <option value="">{t('adSelDefault')}</option>
            <option value="off">{t('adSelNone')}</option>
            {ads.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
        </div>
        <p className="text-xs text-muted">{t('rightsNote')}</p>
        {err && <p role="alert" className="text-sm text-red-400">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy && <Loader2 className="w-4 h-4 animate-spin" />}{t('save')}</button>
      </form>
    </Modal>
  )
}

export default function Streams() {
  const { t, lang } = useI18n()
  const { profile } = useAuth()
  const [rows, setRows] = useState<LiveStream[] | null>(null)
  const [error, setError] = useState(false)
  const [form, setForm] = useState<LiveStream | 'new' | null>(null)
  const staff = profile?.role === 'ADMIN' || profile?.role === 'EDITOR'

  const load = useCallback(() => { setError(false); return listStreams().then(setRows).catch(() => setError(true)) }, [])
  useEffect(() => { void load() }, [load])

  const setStatus = async (s: LiveStream, status: LiveStream['status']) => { await updateStream(s.id, { status }); void load() }

  if (!staff) return <div className="card p-6 text-center text-muted">{t('err_perm2')}</div>

  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t('streamsTitle')}</h1>
        <button type="button" className="btn-primary" onClick={() => setForm('new')}><Plus className="w-4 h-4" /> {t('newStream')}</button>
      </div>
      <p className="card p-4 text-sm text-muted">{t('streamHelp')}</p>

      {error ? <div className="card p-6 text-center">{t('loadFailed')}</div>
        : !rows ? <div className="card p-6 text-center text-muted">{t('loading')}</div>
        : rows.length === 0 ? <div className="card p-6 text-center text-muted">{t('streamsEmpty')}</div>
        : (
          <ul className="space-y-3">
            {rows.map((s) => (
              <li key={s.id} className="card stream-card p-4 space-y-3">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-3">
                    {s.poster_url && <img src={s.poster_url} alt="" className="w-16 h-11 rounded-md object-cover border border-line shrink-0" loading="lazy" />}
                    <div className="min-w-0"><p className="font-medium truncate" dir="auto">{s.title}</p><p className="text-[10px] text-lime/70 font-mono mt-1">STREAM_NODE // {s.slug}</p></div>
                  </div>
                    <p className="text-xs text-muted" dir="ltr">
                      {s.source_type.toUpperCase()}{s.scheduled_at ? ` · ${new Date(s.scheduled_at).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })}` : ''}
                    </p>
                  </div>
                  <span className={`text-xs border rounded-md px-2 py-1 inline-flex items-center gap-1.5 ${TONE[s.status]}`}>
                    {s.status === 'live' && <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />}{t(`ss_${s.status}`)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {s.status !== 'live'
                    ? <button type="button" className="btn-primary !h-9" onClick={() => void setStatus(s, 'live')}><Radio className="w-4 h-4" /> {t('goLive')}</button>
                    : <button type="button" className="btn-ghost text-red-400" onClick={() => void setStatus(s, 'ended')}><Square className="w-4 h-4" /> {t('endLive')}</button>}
                  {s.status === 'ended' && <button type="button" className="btn-ghost" onClick={() => void setStatus(s, 'scheduled')}>{t('reschedule')}</button>}
                  <CopyButton text={liveUrl(s.slug)} label={t('copy')} />
                  <CopyButton text={() => embedCode(`/live/${s.slug}`)} label={t('copyEmbed')} />
                  <a className="btn-ghost" href={liveUrl(s.slug)} target="_blank" rel="noopener noreferrer"><ExternalLink className="w-4 h-4" /><span className="hidden sm:inline">{t('viewPage')}</span></a>
                  <button type="button" className="btn-ghost" onClick={() => setForm(s)}><Pencil className="w-4 h-4" /><span className="hidden sm:inline">{t('edit')}</span></button>
                  <button type="button" className="btn-ghost text-red-400 ms-auto"
                    onClick={() => { if (window.confirm(t('confirmDelete'))) void deleteStream(s.id).then(load) }}>
                    <Trash2 className="w-4 h-4" /><span className="hidden sm:inline">{t('remove')}</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      {form && <StreamForm stream={form === 'new' ? undefined : form} onClose={() => setForm(null)} onSaved={() => void load()} />}
    </section>
  )
}
