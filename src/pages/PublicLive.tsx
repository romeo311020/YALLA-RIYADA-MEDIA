import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AlertTriangle, CalendarClock, Check, FileQuestion, Link2, Loader2, RadioTower, RefreshCw, Share2 } from 'lucide-react'
import AdGate from '../components/player/AdGate'
import BrandBar from '../components/player/BrandBar'
import BrandPlayer from '../components/player/BrandPlayer'
import PublicShell from '../components/player/PublicShell'
import { useI18n } from '../contexts/I18nContext'
import { DEFAULT_BRAND, loadBrand, type Brand } from '../services/brand'
import { getLive, vimeoId, youtubeId, type LiveServer, type PublicLive } from '../services/live'

export default function PublicLivePage({ embed = false }: { embed?: boolean }) {
  const { slug = '' } = useParams()
  const { t, lang } = useI18n()
  const [brand, setBrand] = useState<Brand>(DEFAULT_BRAND)
  const [live, setLive] = useState<PublicLive | null>(null)
  const [active, setActive] = useState(0)
  const [clicked, setClicked] = useState(false)
  const [nonce, setNonce] = useState(0)
  const [copied, setCopied] = useState(false)
  const playerStackRef = useRef<HTMLDivElement>(null)
  const stage = embed ? '' : 'stage'

  useEffect(() => { void loadBrand().then(setBrand).catch(() => undefined) }, [])
  useEffect(() => { document.title = live?.title ? `${live.title} | YALLA RIYADA` : 'YALLA RIYADA | LIVE' }, [live?.title])
  useEffect(() => {
    if (!embed) return
    const previous = document.body.style.overflow
    const previousHtml = document.documentElement.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
      document.documentElement.style.overflow = previousHtml
    }
  }, [embed])

  // poll so the page flips to the player the moment the stream goes live (and back when it ends)
  useEffect(() => {
    let off = false
    const tick = () => getLive(slug).then((r) => { if (!off) setLive(r) })
    void tick()
    const id = window.setInterval(tick, 15000)
    return () => { off = true; window.clearInterval(id) }
  }, [slug])

  const pageUrl = `${window.location.origin}/live/${slug}`
  const canShare = typeof navigator !== 'undefined' && 'share' in navigator
  async function copyLink() {
    try { await navigator.clipboard.writeText(pageUrl); setCopied(true); window.setTimeout(() => setCopied(false), 1800) } catch { /* clipboard blocked */ }
  }
  async function sharePage() {
    try { await navigator.share({ url: pageUrl }) } catch { /* cancelled */ }
  }
  function togglePlayerFullscreen() {
    const target = playerStackRef.current
    if (!target) return
    if (document.fullscreenElement) void document.exitFullscreen()
    else void target.requestFullscreen?.()
  }

  let body
  if (!live) {
    body = <div className="grid place-items-center py-24 text-muted"><Loader2 className="w-7 h-7 animate-spin" /></div>
  } else if (live.status !== 'ok') {
    const failed = live.status === 'error'
    body = (
      <div className="card p-8 max-w-sm mx-auto text-center space-y-3">
        {failed ? <AlertTriangle className="w-9 h-9 mx-auto text-amber-400" /> : <FileQuestion className="w-9 h-9 mx-auto text-amber-400" />}
        <p>{t(failed ? 'pub_error' : 'pub_notFound')}</p>
        {live.reason && <p className="text-xs text-muted" dir="ltr">{live.reason}</p>}
      </div>
    )
  } else if (live.live_status === 'live' && live.source_url) {
    // every server (main + extras) is shown in the same frame with the same logo
    // Embed is a clean, single-player view: use only the primary source.
    // Extra servers remain available on the regular public live page.
    const primaryServer: LiveServer = {
      label: '',
      source_type: live.source_type ?? 'hls',
      source_url: live.source_url,
    }
    const list: LiveServer[] = embed
      ? [primaryServer]
      : [primaryServer, ...(live.servers ?? [])]
    const idx = Math.min(active, list.length - 1)
    const cur = list[idx]
    const yt = cur.source_type === 'youtube' ? youtubeId(cur.source_url) : null
    const vm = cur.source_type === 'iframe' ? vimeoId(cur.source_url) : null
    const src = yt ? `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0&modestbranding=1&playsinline=1`
      : vm ? `https://player.vimeo.com/video/${vm}?autoplay=1` : cur.source_url
    // our own player for HLS and direct video files; other sources show their picture inside our frame
    const kind = cur.source_type === 'file' ? 'video' : cur.source_type === 'iframe' ? 'iframe' : yt ? 'youtube' : 'hls'
    const own = kind === 'hls' || kind === 'video' // our own player: the strip goes under it
    const inner = embed ? 'w-full' : (own ? '' : stage)
    const serverTabs = list.length > 1 ? (
      <div className={`flex gap-1.5 overflow-x-auto [scrollbar-width:none] ${embed ? 'w-full shrink-0 p-1.5 bg-[#05090d]' : 'pb-1'}`} role="tablist" aria-label="servers">
        {list.map((sv, i) => (
          <button
            key={i} type="button" role="tab" aria-selected={i === idx} onClick={() => { setActive(i); setClicked(true) }}
            className={`h-10 shrink-0 min-w-[100px] flex-1 px-3 rounded-lg border text-sm font-semibold transition-all ${
              i === idx ? 'border-[var(--acc)] bg-[var(--acc)] text-black' : 'border-white/10 bg-[#09111d] text-white/75 hover:border-[var(--acc)]/50'}`}
          >
            {sv.label || `${t('serverWord')} ${i + 1}`}
          </button>
        ))}
      </div>
    ) : null
    body = (
      <div className={`live-page ${embed ? 'w-full h-full min-h-0 flex flex-col gap-0 overflow-hidden' : 'space-y-4 pb-6'}`} style={{ ['--acc' as string]: brand.accent_color }}>
        {!embed && <header className="live-heading mx-3 sm:mx-0 flex items-start justify-between gap-3">
          <div className="min-w-0"><p className="live-kicker">YALLA RIYADA <span>// LIVE BROADCAST</span></p><h1 className="!block !animate-none text-xl sm:text-2xl font-extrabold mt-2" dir="auto">{live.title || 'بث مباشر'}</h1>{live.description && <p className="text-sm text-white/55 mt-2 leading-7" dir="auto">{live.description}</p>}</div>
          <span className="live-state shrink-0"><i /> ON AIR</span>
        </header>}
        <div ref={embed ? playerStackRef : undefined} className={embed ? 'live-embed-player-stack' : undefined}>
          <div className={`live-player-frame ${own ? `overflow-hidden bg-black ${stage}` : ''}`} data-protocol={cur.source_type.toUpperCase()}>
            {/* the ad plays once per visit, not again when switching servers */}
            <AdGate key={slug} ad={live.ad} live brand={brand} className={inner}>
              {(o) => (
                <BrandPlayer key={`${src}-${nonce}`} src={src} kind={kind} brand={brand} poster={live.poster_url} title={live.title} showLogo={live.show_logo ?? true} live={kind !== 'video'}
                  blockPopups={live.block_popups ?? true} autoPlay={o.autoPlay} startMuted={o.startMuted && !clicked} className={inner} hideFullscreenControl={embed} />
              )}
            </AdGate>
          </div>
          {(embed || own) && (
            <BrandBar
              brand={brand}
              live={live.live_status === 'live'}
              showLogo={false}
              prominent={embed}
              centerAction={embed ? (
                <button type="button" onClick={togglePlayerFullscreen}
                  className="inline-flex items-center justify-center gap-2 min-h-10 px-4 sm:px-5 rounded-lg !bg-[#B8FF3B] !text-[#07100A] text-sm sm:text-base font-bold border border-[#D7FF8B] shadow-[0_0_16px_rgba(184,255,59,.22)] hover:brightness-105 active:scale-[.98] transition whitespace-nowrap"
                  aria-label="تكبير شاشة المباراة" title="تكبير شاشة المباراة">
                  <span className="text-lg leading-none">⛶</span>
                  <span>تكبير شاشة المباراة</span>
                </button>
              ) : undefined}
            />
          )}
        </div>

        {!embed && <div className="live-telemetry mx-3 sm:mx-0" dir="ltr"><span><i /> CONNECTION ESTABLISHED</span><span>PROTOCOL: {cur.source_type.toUpperCase()}</span><span>NODE: {idx + 1}/{list.length}</span></div>}
        {!embed && (
          <div className="flex flex-col gap-3 px-3 sm:px-0">
            {serverTabs}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-ghost !h-10" onClick={() => setNonce((n) => n + 1)}><RefreshCw className="w-4 h-4" /> {t('reloadPlayer')}</button>
              <button type="button" className="btn-ghost !h-10" onClick={() => void copyLink()}>
                {copied ? <Check className="w-4 h-4 text-lime" /> : <Link2 className="w-4 h-4" />} {copied ? t('copyDone') : t('copyPageLink')}
              </button>
              {canShare && <button type="button" className="btn-ghost !h-10" onClick={() => void sharePage()}><Share2 className="w-4 h-4" /> {t('sharePage')}</button>}
            </div>
          </div>
        )}
      </div>
    )
  } else {
    const ended = live.live_status === 'ended'
    const when = live.scheduled_at
      ? new Date(live.scheduled_at).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'full', timeStyle: 'short' })
      : null
    body = (
      <div className={`relative aspect-video w-full bg-black grid place-items-center text-center px-6 overflow-hidden ${stage}`} style={live.poster_url ? { backgroundImage: `linear-gradient(rgba(2,6,10,.78),rgba(2,6,10,.9)),url("${live.poster_url.replace(/\"/g, '')}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>
        <div className="space-y-3">
          {live.poster_url && <img src={live.poster_url} alt="" className="w-24 h-16 mx-auto rounded-lg object-cover border border-white/15 shadow-xl" />}
          {ended ? <RadioTower className="w-10 h-10 mx-auto text-muted" /> : <CalendarClock className="w-10 h-10 mx-auto text-lime" />}
          <p className="text-lg font-semibold">{ended ? t('pub_liveEnded') : t('pub_liveSoon')}</p>
          {!ended && when && <p className="text-sm text-muted" dir="auto">{when}</p>}
        </div>
      </div>
    )
  }
  return <PublicShell brand={brand} embed={embed}>{body}</PublicShell>
}
