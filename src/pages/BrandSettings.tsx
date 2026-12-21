import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Loader2, Upload } from 'lucide-react'
import BrandBar from '../components/player/BrandBar'
import { LogoMark } from '../components/player/BrandPlayer'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { DEFAULT_BRAND, loadBrand, logoUrl, saveBrand, type Brand, type LogoPosition } from '../services/brand'
import { client } from '../services/supabase'
import { publicPath } from '../utils/urls'
import { loadSettings } from '../services/settings'
import { loadStats } from '../services/stats'
import { uploadOne } from '../services/uploader'
import type { UploadItem } from '../types'

interface Img { id: string; name: string; storage_path: string }

export default function BrandSettings() {
  const { t } = useI18n()
  const { profile } = useAuth()
  const [brand, setBrand] = useState<Brand>(DEFAULT_BRAND)
  const [imgs, setImgs] = useState<Img[]>([])
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState(false)

  const loadImgs = () =>
    client().from('media_files').select('id,name,storage_path')
      .eq('kind', 'image').eq('visibility', 'public').is('deleted_at', null).order('created_at', { ascending: false }).limit(60)
      .then(({ data }) => { const r = (data ?? []) as Img[]; setImgs(r); return r })

  useEffect(() => {
    void Promise.all([loadBrand(), loadImgs()]).then(([b]) => { setBrand({ ...b, bar_text: b.bar_text ?? t('barTextDefault') }); setReady(true) })
  }, [])

  if (profile?.role !== 'ADMIN') return <div className="card p-6 text-center text-muted">{t('adminOnly')}</div>
  if (!ready) return <div className="card p-6 text-center text-muted">{t('loading')}</div>

  const set = <K extends keyof Brand>(k: K, v: Brand[K]) => setBrand((b) => ({ ...b, [k]: v }))
  const url = (p: string) => publicPath(p)
  const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n * 10) / 10))
  const moveTo = (cx: number, cy: number) => {
    const r = stageRef.current?.getBoundingClientRect()
    if (!r || !r.width || !r.height) return
    setBrand((b) => ({ ...b, logo_x: clamp(((cx - r.left) / r.width) * 100), logo_y: clamp(((cy - r.top) / r.height) * 100) }))
  }
  const nudge = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 5 : 1
    const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0
    const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0
    if (!dx && !dy) return
    e.preventDefault()
    setBrand((b) => ({
      ...b,
      logo_x: clamp((b.logo_x ?? (b.logo_position.endsWith('l') ? 10 : 90)) + dx),
      logo_y: clamp((b.logo_y ?? (b.logo_position.startsWith('t') ? 12 : 88)) + dy),
    }))
  }

  async function upload(file: File) {
    setBusy(true); setMsg(null)
    try {
      const [settings, stats] = await Promise.all([loadSettings(), loadStats()])
      const item: UploadItem = { id: crypto.randomUUID(), file, status: 'queued', progress: 0, folderId: null, visibility: 'public', description: 'player logo', skipDuplicates: false }
      await uploadOne(item, { settings, stats }, { onStatus: () => undefined, onProgress: () => undefined }, new AbortController().signal)
      const list = await loadImgs()
      if (list[0]) set('logo_path', list[0].storage_path)
    } catch { setMsg({ ok: false, text: t('err_generic') }) }
    setBusy(false)
  }

  async function save() {
    setBusy(true)
    const r = await saveBrand(brand)
    setBusy(false)
    setMsg({ ok: r !== 'error', text: r === 'ok' ? t('saved') : r === 'legacy' ? t('brandNeedSql') : t('err_generic2') })
  }

  const positions: LogoPosition[] = ['tl', 'tr', 'bl', 'br']

  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold">{t('brandTitle')}</h1>
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="card p-5 space-y-5">
          <div className="space-y-1.5">
            <label htmlFor="pn" className="text-sm text-muted">{t('playerName')}</label>
            <input id="pn" className="input" maxLength={80} value={brand.player_name} onChange={(e) => set('player_name', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ac" className="text-sm text-muted">{t('accent')}</label>
            <div className="flex items-center gap-3">
              <input id="ac" type="color" className="w-12 h-11 rounded-lg bg-transparent border border-line cursor-pointer" value={brand.accent_color} onChange={(e) => set('accent_color', e.target.value)} />
              <span className="text-sm text-muted" dir="ltr">{brand.accent_color}</span>
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="bt" className="text-sm text-muted">{t('barText')}</label>
            <input id="bt" className="input" maxLength={80} value={brand.bar_text ?? ''} onChange={(e) => set('bar_text', e.target.value)} />
            <p className="text-xs text-muted">{t('barTextHint')}</p>
          </div>
          <div className="space-y-2">
            <span className="text-sm text-muted">{t('logo')}</span>
            <p className="text-xs text-muted">{t('logoHint')}</p>
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              <button type="button" onClick={() => set('logo_path', null)} aria-pressed={!brand.logo_path}
                className={`aspect-square rounded-lg border text-xs p-1 ${!brand.logo_path ? 'border-lime text-lime' : 'border-line text-muted'}`}>{t('logoNone')}</button>
              {imgs.map((i) => (
                <button key={i.id} type="button" title={i.name} onClick={() => set('logo_path', i.storage_path)} aria-pressed={brand.logo_path === i.storage_path}
                  className={`aspect-square rounded-lg border p-1.5 bg-[repeating-conic-gradient(#1a2233_0_25%,#121a29_0_50%)] bg-[length:12px_12px] ${brand.logo_path === i.storage_path ? 'border-lime' : 'border-line'}`}>
                  <img src={url(i.storage_path)} alt={i.name} className="w-full h-full object-contain" loading="lazy" />
                </button>
              ))}
            </div>
            <input ref={fileRef} type="file" accept=".png,.svg,.webp,.jpg,.jpeg" className="sr-only"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = '' }} />
            <button type="button" className="btn-ghost" disabled={busy} onClick={() => fileRef.current?.click()}><Upload className="w-4 h-4" /> {t('logoUpload')}</button>
          </div>
          <div className="space-y-1.5">
            <span className="text-sm text-muted">{t('logoPos')}</span>
            <div className="grid grid-cols-2 gap-2">
              {positions.map((p) => (
                <button key={p} type="button" aria-pressed={brand.logo_x === null && brand.logo_position === p} onClick={() => setBrand((b) => ({ ...b, logo_position: p, logo_x: null, logo_y: null }))}
                  className={`h-10 rounded-lg border text-sm ${brand.logo_x === null && brand.logo_position === p ? 'border-lime bg-lime/10 text-lime' : 'border-line text-white/70 hover:bg-white/5'}`}>{t(`pos_${p}`)}</button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="lo" className="text-sm text-muted flex justify-between"><span>{t('logoOpacity')}</span><span dir="ltr">{Math.round(brand.logo_opacity * 100)}%</span></label>
            <input id="lo" type="range" min={10} max={100} className="w-full accent-[#B8FF3B]" value={Math.round(brand.logo_opacity * 100)} onChange={(e) => set('logo_opacity', Number(e.target.value) / 100)} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ls" className="text-sm text-muted flex justify-between"><span>{t('logoSize')}</span><span dir="ltr">{brand.logo_size}%</span></label>
            <input id="ls" type="range" min={4} max={40} className="w-full accent-[#B8FF3B]" value={brand.logo_size} onChange={(e) => set('logo_size', Number(e.target.value))} />
          </div>
          <button type="button" className="btn-primary w-full" disabled={busy} onClick={() => void save()}>{busy && <Loader2 className="w-4 h-4 animate-spin" />}{t('save')}</button>
          {msg && <p role="status" className={`text-sm ${msg.ok ? 'text-lime' : 'text-red-400'}`}>{msg.text}</p>}
        </div>

        <div className="space-y-2 lg:sticky lg:top-4 self-start">
          <p className="text-sm text-muted">{t('livePreview')}</p>
          <p className="text-xs text-muted">{t('logoFree')}</p>
          <div className="rounded-card overflow-hidden border border-line bg-black">
            <div
              ref={stageRef} dir="ltr" tabIndex={0} role="application" aria-label={t('logoPos')}
              className={`relative aspect-video w-full touch-none select-none ${drag ? 'cursor-grabbing' : 'cursor-crosshair'} bg-gradient-to-br from-[#0b1220] via-[#142036] to-black`}
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag(true); moveTo(e.clientX, e.clientY) }}
              onPointerMove={(e) => { if (drag) moveTo(e.clientX, e.clientY) }}
              onPointerUp={() => setDrag(false)} onPointerCancel={() => setDrag(false)} onKeyDown={nudge}
            >
              <div className="absolute inset-0 grid place-items-center pointer-events-none">
                <span className="grid place-items-center w-[72px] h-[72px] rounded-full text-black" style={{ background: brand.accent_color }}>
                  <svg viewBox="0 0 24 24" className="w-8 h-8 translate-x-0.5" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                </span>
              </div>
              {logoUrl(brand) && <LogoMark brand={brand} />}
            </div>
            <BrandBar brand={brand} live showLogo={false} />
          </div>
          {brand.logo_x !== null && brand.logo_y !== null && <p className="text-xs text-muted" dir="ltr">X {brand.logo_x}% · Y {brand.logo_y}%</p>}
        </div>
      </div>
    </section>
  )
}
