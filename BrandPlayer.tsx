import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import type Hls from 'hls.js'
import {
  Download, Loader2, Shield, ShieldOff, Maximize, Minimize, Pause, PictureInPicture2, Play, RotateCcw, RotateCw, Settings, Volume2, VolumeX,
} from 'lucide-react'
import { useI18n } from '../../contexts/I18nContext'
import { logoUrl, type Brand } from '../../services/brand'

export type PlayerKind = 'video' | 'audio' | 'hls' | 'youtube' | 'iframe'

interface Props {
  src: string
  kind: PlayerKind
  brand: Brand
  showLogo?: boolean
  title?: string
  live?: boolean
  downloadUrl?: string | null
  autoPlay?: boolean
  startMuted?: boolean // autoplay muted (default) or with sound, e.g. right after a user click
  className?: string
}

const fmt = (s: number) => {
  if (!Number.isFinite(s) || s < 0) return '0:00'
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60)
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`
}

const POS: Record<Brand['logo_position'], CSSProperties> = {
  tl: { top: '3%', left: '2.5%' }, tr: { top: '3%', right: '2.5%' },
  bl: { left: '2.5%' }, br: { right: '2.5%' },
}

export function LogoMark({ brand, lifted }: { brand: Brand; lifted?: boolean }) {
  const url = logoUrl(brand)
  if (!url) return null
  const bottom = brand.logo_position === 'bl' || brand.logo_position === 'br'
  return (
    <img
      src={url} alt="" draggable={false}
      className="absolute pointer-events-none select-none transition-all duration-300"
      style={{
        ...POS[brand.logo_position], width: `${brand.logo_size}%`, opacity: brand.logo_opacity,
        ...(bottom ? { bottom: lifted ? '64px' : '4%' } : {}),
      }}
    />
  )
}

export default function BrandPlayer({ src, kind, brand, showLogo = true, title: _title, live = false, downloadUrl, autoPlay = false, startMuted = true, className = '' }: Props) {
  const { t } = useI18n()
  const box = useRef<HTMLDivElement>(null)
  const vid = useRef<HTMLVideoElement>(null)
  const hlsRef = useRef<Hls | null>(null)
  const hideTimer = useRef<number>()

  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [buffered, setBuffered] = useState(0)
  const [volume, setVolume] = useState(1)
  const [muted, setMuted] = useState(autoPlay && startMuted)
  const [rate, setRate] = useState(1)
  const [busy, setBusy] = useState(true)
  const [waiting, setWaiting] = useState(false) // live stream not available yet, retrying
  const [error, setError] = useState(false)
  const [full, setFull] = useState(false)
  const [ui, setUi] = useState(true)
  const [menu, setMenu] = useState(false)
  const [levels, setLevels] = useState<{ index: number; height: number }[]>([])
  const [level, setLevel] = useState(-1)
  const [attempt, setAttempt] = useState(0)
  const [frameKey, setFrameKey] = useState(0)
  const [shield, setShield] = useState(true) // block popups / redirects coming from external player pages

  const isLive = live || duration === Infinity
  const accent = { '--acc': brand.accent_color } as CSSProperties

  // ---- source loading (native, or hls.js loaded on demand) ----
  useEffect(() => {
    const v = vid.current
    if (!v || kind === 'youtube' || kind === 'iframe') return
    let cancelled = false
    let retry: number | undefined
    setError(false); setWaiting(false); setBusy(true); setLevels([]); setLevel(-1)

    if (kind !== 'hls') { v.src = src; v.load(); if (autoPlay) void v.play().catch(() => undefined); return }

    void import('hls.js').then(({ default: HlsLib }) => {
      if (cancelled) return
      if (HlsLib.isSupported()) {
        const hls = new HlsLib({ lowLatencyMode: true, liveSyncDurationCount: 3, enableWorker: true })
        hlsRef.current = hls
        hls.loadSource(src)
        hls.attachMedia(v)
        hls.on(HlsLib.Events.MANIFEST_PARSED, (_e, d) => {
          setWaiting(false); setBusy(false)
          setLevels(d.levels.map((l, index) => ({ index, height: l.height })).filter((l) => l.height).sort((a, b) => b.height - a.height))
          if (autoPlay) void v.play().catch(() => undefined)
        })
        hls.on(HlsLib.Events.ERROR, (_e, d) => {
          if (!d.fatal) return
          if (d.type === HlsLib.ErrorTypes.NETWORK_ERROR) {
            setWaiting(true)
            retry = window.setTimeout(() => { hls.startLoad() }, 5000) // stream may simply not have started yet
          } else if (d.type === HlsLib.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError()
          else { setError(true); setBusy(false) }
        })
      } else if (v.canPlayType('application/vnd.apple.mpegurl')) {
        v.src = src // Safari / iOS native HLS
        if (autoPlay) void v.play().catch(() => undefined)
      } else { setError(true); setBusy(false) }
    })
    return () => {
      cancelled = true
      window.clearTimeout(retry)
      hlsRef.current?.destroy()
      hlsRef.current = null
    }
  }, [src, kind, autoPlay, attempt])

  // ---- media events ----
  useEffect(() => {
    const v = vid.current
    if (!v || kind === 'youtube' || kind === 'iframe') return
    const on = <K extends keyof HTMLMediaElementEventMap>(e: K, f: () => void) => { v.addEventListener(e, f); return () => v.removeEventListener(e, f) }
    const offs = [
      on('play', () => setPlaying(true)), on('pause', () => setPlaying(false)),
      on('timeupdate', () => {
        setTime(v.currentTime)
        if (v.buffered.length) setBuffered(v.buffered.end(v.buffered.length - 1))
      }),
      on('durationchange', () => setDuration(v.duration)),
      on('loadedmetadata', () => { setBusy(false); setDuration(v.duration) }),
      on('waiting', () => setBusy(true)), on('canplay', () => setBusy(false)), on('playing', () => { setBusy(false); setWaiting(false) }),
      on('volumechange', () => { setVolume(v.volume); setMuted(v.muted) }),
      on('ratechange', () => setRate(v.playbackRate)),
      on('error', () => { if (kind !== 'hls') { setError(true); setBusy(false) } }),
    ]
    return () => offs.forEach((o) => o())
  }, [kind])

  useEffect(() => {
    const f = () => setFull(document.fullscreenElement === box.current)
    document.addEventListener('fullscreenchange', f)
    return () => document.removeEventListener('fullscreenchange', f)
  }, [])

  // ---- controls ----
  const poke = useCallback(() => {
    setUi(true)
    window.clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => setUi(false), 2800)
  }, [])
  useEffect(() => () => window.clearTimeout(hideTimer.current), [])

  const toggle = () => { const v = vid.current; if (!v) return; if (v.paused) void v.play().catch(() => undefined); else v.pause() }
  const seekBy = (d: number) => { const v = vid.current; if (v && !isLive) v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + d)) }
  const goLive = () => {
    const v = vid.current
    if (!v) return
    const pos = hlsRef.current?.liveSyncPosition
    if (pos) v.currentTime = pos
    else if (v.seekable.length) v.currentTime = v.seekable.end(v.seekable.length - 1)
    void v.play().catch(() => undefined)
  }
  const toggleMute = () => { const v = vid.current; if (v) v.muted = !v.muted }
  const toggleFull = () => {
    const el = box.current, v = vid.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null
    if (!el) return
    if (document.fullscreenElement) void document.exitFullscreen()
    else if (el.requestFullscreen) void el.requestFullscreen()
    else v?.webkitEnterFullscreen?.() // iOS Safari
  }
  const pip = () => { const v = vid.current; if (!v) return; if (document.pictureInPictureElement) void document.exitPictureInPicture(); else void v.requestPictureInPicture?.().catch(() => undefined) }
  const pickLevel = (i: number) => { if (hlsRef.current) hlsRef.current.currentLevel = i; setLevel(i); setMenu(false) }
  const pickRate = (r: number) => { if (vid.current) vid.current.playbackRate = r; setMenu(false) }

  const onKey = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === 'INPUT' && (e.target as HTMLInputElement).type === 'range' && e.key.startsWith('Arrow')) return
    const v = vid.current
    switch (e.key) {
      case ' ': case 'k': e.preventDefault(); toggle(); break
      case 'ArrowRight': e.preventDefault(); seekBy(10); break
      case 'ArrowLeft': e.preventDefault(); seekBy(-10); break
      case 'ArrowUp': e.preventDefault(); if (v) v.volume = Math.min(1, v.volume + 0.1); break
      case 'ArrowDown': e.preventDefault(); if (v) v.volume = Math.max(0, v.volume - 0.1); break
      case 'm': toggleMute(); break
      case 'f': toggleFull(); break
      default: return
    }
    poke()
  }

  // ---- External pages (YouTube, other players): their picture inside OUR frame ----
  // Their controls stay theirs. Our identity is the frame around them: stage, LIVE tag, logo bar, fullscreen.
  // Nothing is drawn over a YouTube player (their rules); the logo watermark is only used on other pages.
  if (kind === 'youtube' || kind === 'iframe') {
    const bar = showLogo ? logoUrl(brand) : null
    return (
      <div ref={box} dir="ltr" style={accent} className={`relative w-full bg-black overflow-hidden flex flex-col ${full ? 'h-full' : ''} ${className}`}>
        <div className={`relative w-full bg-black ${full ? 'flex-1 min-h-0' : 'aspect-video'}`}>
          <iframe
            key={`${frameKey}${shield}`} src={src} title="" className="absolute inset-0 w-full h-full border-0"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"
            sandbox={kind === 'iframe' && shield ? 'allow-scripts allow-same-origin allow-presentation allow-forms' : undefined}
          />
          {kind === 'iframe' && showLogo && <LogoMark brand={brand} />}
        </div>
        <div className="h-12 shrink-0 flex items-center gap-3 px-3 bg-gradient-to-b from-[#0b1220] to-[#070a12] border-t border-[var(--acc)]/30">
          {live && (
            <span className="h-6 px-2 inline-flex items-center gap-1.5 rounded bg-signal text-[11px] font-bold text-white">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> {t('pl_live2')}
            </span>
          )}
          <span className="flex-1" />
          {kind === 'iframe' && (
            <button type="button" onClick={() => setShield((v) => !v)} aria-pressed={shield}
              title={shield ? 'حماية من النوافذ المنبثقة: مفعّلة' : 'الحماية متوقفة'}
              className={`grid place-items-center w-9 h-9 rounded-md transition-colors hover:bg-white/10 ${shield ? 'text-[var(--acc)]' : 'text-white/50'}`}>
              {shield ? <Shield className="w-4 h-4" /> : <ShieldOff className="w-4 h-4" />}
            </button>
          )}
          <button type="button" onClick={() => setFrameKey((n) => n + 1)} aria-label={t('retry')} className="grid place-items-center w-9 h-9 rounded-md text-white/80 hover:text-white hover:bg-white/10 transition-colors">
            <RotateCcw className="w-4 h-4" />
          </button>
          {bar && <img src={bar} alt="" draggable={false} className="h-6 max-w-[120px] object-contain opacity-90" />}
          <button type="button" onClick={toggleFull} aria-label={t('pl_fullscreen')} className="grid place-items-center w-9 h-9 rounded-md text-white/90 hover:text-white hover:bg-white/10 transition-colors">
            {full ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
          </button>
        </div>
      </div>
    )
  }

  const pct = duration && Number.isFinite(duration) ? (time / duration) * 100 : 0
  const bufPct = duration && Number.isFinite(duration) ? (buffered / duration) * 100 : 0
  const showUi = ui || !playing || menu
  const btn = 'grid place-items-center w-9 h-9 rounded-md text-white/90 hover:text-white hover:bg-white/10 transition-colors'

  return (
    <div
      ref={box} dir="ltr" tabIndex={0} style={accent} onKeyDown={onKey}
      onMouseMove={poke} onTouchStart={poke} onMouseLeave={() => playing && setUi(false)}
      className={`relative aspect-video w-full bg-black overflow-hidden select-none outline-none focus-visible:ring-2 focus-visible:ring-[var(--acc)] ${full ? '!aspect-auto h-full' : ''} ${className}`}
    >
      <video
        ref={vid} playsInline preload="metadata" muted={muted && autoPlay ? true : undefined}
        className="absolute inset-0 w-full h-full object-contain"
        onClick={toggle} onDoubleClick={toggleFull}
        onContextMenu={downloadUrl ? undefined : (e) => e.preventDefault()}
        controlsList="nodownload noplaybackrate" disablePictureInPicture={false}
      />

      {kind === 'audio' && (
        <div className="absolute inset-0 grid place-items-center pointer-events-none bg-gradient-to-br from-black via-[#0b1220] to-black">
          <div className="text-center px-6">
            {logoUrl(brand) && <img src={logoUrl(brand)!} alt="" className="mx-auto max-h-24 max-w-[40%] object-contain opacity-90" />}
          </div>
        </div>
      )}

      {showLogo && kind !== 'audio' && <LogoMark brand={brand} lifted={showUi} />}

      {isLive && playing && !error && (
        <div className={`absolute top-3 ${brand.logo_position === 'tl' || brand.logo_position === 'bl' ? 'right-3' : 'left-3'} pointer-events-none transition-opacity duration-300 ${showUi ? 'opacity-100' : 'opacity-0'}`}>
          <span className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-signal text-white text-[11px] font-bold tracking-wider shadow-lg">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> {t('pl_live')}
          </span>
        </div>
      )}

      {/* centre: big play / spinner / error */}
      {error ? (
        <div className="absolute inset-0 grid place-items-center bg-black/80 text-center px-6">
          <div className="space-y-3">
            <p className="text-white/90 text-sm">{t('pl_error')}</p>
            <button type="button" onClick={() => setAttempt((n) => n + 1)} className="inline-flex items-center gap-2 h-9 px-4 rounded-lg border border-white/20 text-sm text-white hover:bg-white/10">
              <RotateCcw className="w-4 h-4" /> {t('retry')}
            </button>
          </div>
        </div>
      ) : waiting ? (
        <div className="absolute inset-0 grid place-items-center bg-black/70 text-center px-6 pointer-events-none">
          <div className="space-y-3 text-white/90 text-sm"><Loader2 className="w-8 h-8 mx-auto animate-spin text-[var(--acc)]" />{t('pl_waiting')}</div>
        </div>
      ) : busy ? (
        <div className="absolute inset-0 grid place-items-center pointer-events-none"><Loader2 className="w-10 h-10 animate-spin text-[var(--acc)]" /></div>
      ) : !playing ? (
        <button type="button" onClick={toggle} aria-label={t('pl_play')} className="absolute inset-0 grid place-items-center group">
          <span className="relative grid place-items-center w-[76px] h-[76px] rounded-full bg-[var(--acc)] text-black transition-transform duration-200 group-hover:scale-110"
            style={{ boxShadow: '0 0 0 8px rgba(255,255,255,0.12), 0 18px 50px -10px rgba(0,0,0,0.8)' }}>
            <Play className="w-8 h-8 translate-x-0.5" fill="currentColor" />
          </span>
        </button>
      ) : null}

      {autoPlay && muted && playing && (
        <button type="button" onClick={toggleMute} className="absolute top-14 inset-x-0 mx-auto w-fit px-4 h-9 rounded-full bg-black/70 border border-white/20 text-sm text-white inline-flex items-center gap-2">
          <VolumeX className="w-4 h-4" /> {t('pl_unmuteHint')}
        </button>
      )}

      {/* bottom bar */}
      <div className={`absolute inset-x-0 bottom-0 pt-16 bg-gradient-to-t from-black/80 via-black/30 to-transparent transition-opacity duration-300 ${showUi ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
       <div className="mx-2 mb-2 sm:mx-3 sm:mb-3 px-2 pb-1 pt-0.5 rounded-xl bg-black/50 backdrop-blur-md border border-white/10">
        {!isLive && (
          <div className="relative h-5 group focus-within:ring-2 focus-within:ring-[var(--acc)] rounded">
            <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-1 group-hover:h-1.5 rounded-full bg-white/20 transition-all overflow-hidden">
              <div className="absolute inset-y-0 left-0 bg-white/30" style={{ width: `${bufPct}%` }} />
              <div className="absolute inset-y-0 left-0 bg-[var(--acc)]" style={{ width: `${pct}%` }} />
            </div>
            <span className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[var(--acc)] shadow scale-0 group-hover:scale-100 transition-transform pointer-events-none" style={{ left: `${pct}%` }} />
            <input
              type="range" min={0} max={duration || 0} step={0.1} value={time} aria-label="seek"
              onChange={(e) => { if (vid.current) vid.current.currentTime = Number(e.target.value) }}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>
        )}
        <div className="flex items-center gap-1 mt-1">
          <button type="button" className={btn} onClick={toggle} aria-label={playing ? t('pl_pause') : t('pl_play')}>
            {playing ? <Pause className="w-5 h-5" fill="currentColor" /> : <Play className="w-5 h-5" fill="currentColor" />}
          </button>
          {!isLive && <>
            <button type="button" className={`${btn} hidden sm:grid`} onClick={() => seekBy(-10)} aria-label={t('pl_back10')}><RotateCcw className="w-4 h-4" /></button>
            <button type="button" className={`${btn} hidden sm:grid`} onClick={() => seekBy(10)} aria-label={t('pl_fwd10')}><RotateCw className="w-4 h-4" /></button>
          </>}
          <div className="group/vol flex items-center">
            <button type="button" className={btn} onClick={toggleMute} aria-label={muted ? t('pl_unmute') : t('pl_mute')}>
              {muted || volume === 0 ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
            <input
              type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} aria-label="volume"
              onChange={(e) => { const v = vid.current; if (v) { v.volume = Number(e.target.value); v.muted = Number(e.target.value) === 0 } }}
              className="hidden sm:block w-0 opacity-0 group-hover/vol:w-20 group-hover/vol:opacity-100 focus:w-20 focus:opacity-100 transition-all accent-[var(--acc)] cursor-pointer"
            />
          </div>
          {isLive ? (
            <button type="button" onClick={goLive} className="ms-2 inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-red-600 text-white text-xs font-bold tracking-wide hover:bg-red-500" title={t('pl_goLive')}>
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> {t('pl_live')}
            </button>
          ) : (
            <span className="ms-2 text-xs text-white/80 tabular-nums">{fmt(time)} / {fmt(duration)}</span>
          )}
          <div className="flex-1" />
          {downloadUrl && <a href={downloadUrl} className={btn} aria-label={t('pl_download')} title={t('pl_download')}><Download className="w-4 h-4" /></a>}
          {kind !== 'audio' && (
            <div className="relative">
              <button type="button" className={btn} onClick={() => setMenu((m) => !m)} aria-label={t('pl_settings')} aria-expanded={menu}><Settings className="w-4 h-4" /></button>
              {menu && (
                <div className="absolute bottom-11 end-0 w-44 max-h-64 overflow-auto rounded-lg bg-[#0b1220]/95 border border-white/15 p-1.5 text-sm text-white shadow-xl">
                  {levels.length > 0 && <>
                    <p className="px-2 py-1 text-xs text-white/50">{t('pl_quality')}</p>
                    {[{ index: -1, height: 0 }, ...levels].map((l) => (
                      <button key={l.index} type="button" onClick={() => pickLevel(l.index)}
                        className={`w-full text-start px-2 py-1.5 rounded hover:bg-white/10 ${level === l.index ? 'text-[var(--acc)]' : ''}`}>
                        {l.index === -1 ? t('pl_auto') : `${l.height}p`}
                      </button>
                    ))}
                  </>}
                  {!isLive && <>
                    <p className="px-2 py-1 text-xs text-white/50">{t('pl_speed')}</p>
                    {[0.5, 0.75, 1, 1.25, 1.5, 2].map((r) => (
                      <button key={r} type="button" onClick={() => pickRate(r)}
                        className={`w-full text-start px-2 py-1.5 rounded hover:bg-white/10 ${rate === r ? 'text-[var(--acc)]' : ''}`}>
                        {r === 1 ? t('pl_normal') : `${r}x`}
                      </button>
                    ))}
                  </>}
                </div>
              )}
            </div>
          )}
          {kind !== 'audio' && document.pictureInPictureEnabled && (
            <button type="button" className={`${btn} hidden sm:grid`} onClick={pip} aria-label={t('pl_pip')}><PictureInPicture2 className="w-4 h-4" /></button>
          )}
          {kind !== 'audio' && (
            <button type="button" className={btn} onClick={toggleFull} aria-label={t('pl_fullscreen')}>
              {full ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
            </button>
          )}
        </div>
       </div>
      </div>
    </div>
  )
}
