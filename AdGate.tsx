import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Play, VolumeX } from 'lucide-react'
import { useI18n } from '../../contexts/I18nContext'
import type { PlayerAd } from '../../services/ads'
import type { Brand } from '../../services/brand'

type Phase = 'poster' | 'ad' | 'main'

/**
 * Plays an optional pre-roll ad before the real player.
 * - video with an ad: the viewer presses play -> ad (with sound) -> content starts by itself
 * - live with an ad: the ad starts muted straight away -> live starts by itself
 * No ad: renders the player untouched.
 */
export default function AdGate({ ad, live = false, brand, className = '', children }: {
  ad?: PlayerAd | null
  live?: boolean
  brand: Brand
  className?: string
  children: (o: { autoPlay: boolean; startMuted: boolean }) => ReactNode
}) {
  const { t } = useI18n()
  const frozen = useRef<PlayerAd | null>(ad ?? null) // decided once per page load, even if the page re-polls
  const a = frozen.current
  const [phase, setPhase] = useState<Phase>(!a ? 'main' : live ? 'ad' : 'poster')
  const [gesture, setGesture] = useState(false)
  const [soundOn, setSoundOn] = useState(false)
  const [left, setLeft] = useState(a?.skip_after ?? 0)
  const [progress, setProgress] = useState(0)
  const vref = useRef<HTMLVideoElement>(null)
  const finish = useCallback(() => setPhase('main'), [])

  // skip countdown, and the timer for image ads
  useEffect(() => {
    if (phase !== 'ad' || !a) return
    const started = Date.now()
    const id = window.setInterval(() => {
      const s = (Date.now() - started) / 1000
      if (a.skip_after !== null) setLeft(Math.max(0, Math.ceil(a.skip_after - s)))
      if (a.kind === 'image') {
        setProgress(Math.min(100, (s / a.image_seconds) * 100))
        if (s >= a.image_seconds) finish()
      }
    }, 250)
    return () => window.clearInterval(id)
  }, [phase, a, finish])

  // a video ad must never trap the viewer: blocked autoplay or a dead URL falls through to the content
  useEffect(() => {
    if (phase !== 'ad' || !a || a.kind !== 'video') return
    void vref.current?.play().catch(() => finish())
    const id = window.setTimeout(() => { const v = vref.current; if (!v || v.readyState < 2) finish() }, 10000)
    return () => window.clearTimeout(id)
  }, [phase, a, finish])

  if (!a || phase === 'main') {
    return <>{children({ autoPlay: live || (Boolean(a) && phase === 'main'), startMuted: !(gesture || soundOn) })}</>
  }

  const accent = { ['--acc' as string]: brand.accent_color } as CSSProperties
  const box = `relative aspect-video w-full bg-black overflow-hidden select-none ${className}`

  if (phase === 'poster') {
    return (
      <div dir="ltr" style={accent} className={box}>
        <button type="button" onClick={() => { setGesture(true); setPhase('ad') }} aria-label={t('pl_play')} className="absolute inset-0 grid place-items-center group">
          <span className="grid place-items-center w-[76px] h-[76px] rounded-full bg-[var(--acc)] text-black shadow-xl transition-transform group-hover:scale-105">
            <Play className="w-8 h-8 translate-x-0.5" fill="currentColor" />
          </span>
        </button>
      </div>
    )
  }

  const muted = !(gesture || soundOn)
  return (
    <div dir="ltr" style={accent} className={box}>
      {a.kind === 'video' ? (
        <video
          ref={vref} src={a.url} playsInline autoPlay muted={muted} className="absolute inset-0 w-full h-full object-contain"
          onEnded={finish} onError={finish}
          onTimeUpdate={(e) => { const v = e.currentTarget; if (v.duration) setProgress((v.currentTime / v.duration) * 100) }}
        />
      ) : (
        <img src={a.url} alt="" className="absolute inset-0 w-full h-full object-contain" onError={finish} />
      )}
      {a.click_url && <a href={a.click_url} target="_blank" rel="noopener noreferrer sponsored" className="absolute inset-0" aria-label={t('adBadge')} />}

      <span className="absolute top-3 start-3 h-6 px-2 grid place-items-center rounded bg-black/70 border border-white/20 text-[11px] font-bold text-white pointer-events-none">
        {t('adBadge')}
      </span>

      {a.kind === 'video' && muted && (
        <button
          type="button" className="absolute bottom-4 start-3 h-9 px-3 rounded-full bg-black/70 border border-white/20 text-sm text-white inline-flex items-center gap-2"
          onClick={() => { setSoundOn(true); if (vref.current) vref.current.muted = false }}
        >
          <VolumeX className="w-4 h-4" /> {t('adUnmute')}
        </button>
      )}

      {a.skip_after !== null && (
        left > 0 ? (
          <span className="absolute bottom-4 end-3 h-9 px-3 grid place-items-center rounded-lg bg-black/70 border border-white/15 text-sm text-white/80">{t('adSkipIn')} {left}</span>
        ) : (
          <button type="button" onClick={finish} className="absolute bottom-4 end-3 h-9 px-4 rounded-lg bg-white text-black text-sm font-bold hover:bg-white/90">{t('adSkip')}</button>
        )
      )}

      <div className="absolute inset-x-0 bottom-0 h-1 bg-white/15 pointer-events-none">
        <div className="h-full bg-[var(--acc)]" style={{ width: `${progress}%` }} />
      </div>
    </div>
  )
}
