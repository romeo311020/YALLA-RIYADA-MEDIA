import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Maximize, Minimize, Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { useI18n } from '../../contexts/I18nContext'
import { logoUrl, type Brand } from '../../services/brand'

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void }
}

let apiPromise: Promise<void> | null = null
function loadYouTubeApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve()
  if (apiPromise) return apiPromise
  apiPromise = new Promise<void>((resolve) => {
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve() }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.async = true
    document.head.appendChild(s)
  })
  return apiPromise
}

/**
 * YouTube picture + OUR control strip.
 * YouTube's own control bar is switched off with its official `controls=0` option. Their logo, title and links stay visible and
 * untouched; our buttons (play/pause, sound, fullscreen) live in a strip under the picture, never on top of it.
 */
export default function YouTubePlayer({ videoId, brand, showLogo = true, live = false, autoPlay = true, startMuted = true, className = '' }: {
  videoId: string; brand: Brand; showLogo?: boolean; live?: boolean; autoPlay?: boolean; startMuted?: boolean; className?: string
}) {
  const { t } = useI18n()
  const box = useRef<HTMLDivElement>(null)
  const holder = useRef<HTMLDivElement>(null)
  const pl = useRef<any>(null)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(autoPlay && startMuted)
  const [vol, setVol] = useState(100)
  const [full, setFull] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let dead = false
    void loadYouTubeApi().then(() => {
      if (dead || !holder.current) return
      const target = document.createElement('div') // created outside React so React never fights the iframe
      holder.current.appendChild(target)
      pl.current = new window.YT.Player(target, {
        videoId,
        host: 'https://www.youtube-nocookie.com',
        playerVars: {
          autoplay: autoPlay ? 1 : 0, mute: autoPlay && startMuted ? 1 : 0, controls: 0, rel: 0, modestbranding: 1,
          iv_load_policy: 3, playsinline: 1, fs: 0, disablekb: 1, origin: window.location.origin,
        },
        events: {
          onReady: (e: any) => {
            if (dead) return
            e.target.getIframe().className = 'absolute inset-0 w-full h-full border-0'
            setMuted(Boolean(e.target.isMuted()))
            setVol(Number(e.target.getVolume()) || 100)
          },
          onStateChange: (e: any) => setPlaying(e.data === 1 || e.data === 3),
          onError: () => setFailed(true),
        },
      })
    })
    return () => { dead = true; try { pl.current?.destroy() } catch { /* already gone */ } pl.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId])

  useEffect(() => {
    const on = () => setFull(document.fullscreenElement === box.current)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])

  const togglePlay = () => { const p = pl.current; if (!p) return; if (playing) p.pauseVideo(); else p.playVideo() }
  const toggleMute = () => {
    const p = pl.current
    if (!p) return
    if (muted) { p.unMute(); if (vol === 0) { p.setVolume(70); setVol(70) }; setMuted(false) } else { p.mute(); setMuted(true) }
  }
  const changeVol = (v: number) => {
    const p = pl.current
    setVol(v)
    if (!p) return
    p.setVolume(v)
    if (v > 0 && muted) { p.unMute(); setMuted(false) }
    if (v === 0) { p.mute(); setMuted(true) }
  }
  const toggleFull = () => {
    const el = box.current
    if (!el) return
    if (document.fullscreenElement) void document.exitFullscreen()
    else void el.requestFullscreen?.()
  }

  const logo = showLogo ? logoUrl(brand) : null
  const btn = 'grid place-items-center w-10 h-10 rounded-lg text-white/90 hover:text-white hover:bg-white/10 transition-colors'
  const accent = { ['--acc' as string]: brand.accent_color } as CSSProperties

  return (
    <div ref={box} dir="ltr" style={accent} className={`relative w-full bg-black overflow-hidden flex flex-col ${full ? 'h-full' : ''} ${className}`}>
      <div className={`relative w-full bg-black ${full ? 'flex-1 min-h-0' : 'aspect-video'}`}>
        <div ref={holder} className="absolute inset-0" />
        {failed && (
          <div className="absolute inset-0 grid place-items-center bg-black/90 text-center px-6 text-sm text-white/80">{t('ytError')}</div>
        )}
      </div>

      <div className="h-14 shrink-0 flex items-center gap-1.5 px-3 bg-[#070a12] border-t border-white/10">
        <button type="button" onClick={togglePlay} aria-label={playing ? t('pl_pause') : t('pl_play')}
          className="grid place-items-center w-10 h-10 rounded-full bg-[var(--acc)] text-black hover:brightness-110 transition">
          {playing ? <Pause className="w-5 h-5" fill="currentColor" /> : <Play className="w-5 h-5 translate-x-px" fill="currentColor" />}
        </button>
        <button type="button" onClick={toggleMute} aria-label={muted ? t('pl_unmute') : t('pl_mute')} className={btn}>
          {muted || vol === 0 ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
        <input
          type="range" min={0} max={100} value={muted ? 0 : vol} onChange={(e) => changeVol(Number(e.target.value))}
          aria-label={t('pl_mute')} className="hidden sm:block w-24 accent-[var(--acc)] cursor-pointer"
        />
        {live && (
          <span className="ms-2 h-6 px-2 inline-flex items-center gap-1.5 rounded bg-signal text-[11px] font-bold text-white">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> {t('pl_live2')}
          </span>
        )}
        <span className="flex-1" />
        {logo && <img src={logo} alt="" draggable={false} className="h-7 max-w-[130px] object-contain opacity-90 me-1" />}
        <button type="button" onClick={toggleFull} aria-label={t('pl_fullscreen')} className={btn}>
          {full ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
        </button>
      </div>
    </div>
  )
}
