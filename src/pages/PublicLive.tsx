import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AlertTriangle, CalendarClock, FileQuestion, Loader2, RadioTower } from 'lucide-react'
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
  const stage = embed ? '' : 'stage'

  useEffect(() => { void loadBrand().then(setBrand).catch(() => undefined) }, [])
  useEffect(() => { document.title = '▶' }, [])

  // poll so the page flips to the player the moment the stream goes live (and back when it ends)
  useEffect(() => {
    let off = false
    const tick = () => getLive(slug).then((r) => { if (!off) setLive(r) })
    void tick()
    const id = window.setInterval(tick, 15000)
    return () => { off = true; window.clearInterval(id) }
  }, [slug])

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
    const list: LiveServer[] = [
      { label: '', source_type: live.source_type ?? 'hls', source_url: live.source_url },
      ...(live.servers ?? []),
    ]
    const idx = Math.min(active, list.length - 1)
    const cur = list[idx]
    const yt = cur.source_type === 'youtube' ? youtubeId(cur.source_url) : null
    const vm = cur.source_type === 'iframe' ? vimeoId(cur.source_url) : null
    const src = yt ? `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0&modestbranding=1&playsinline=1`
      : vm ? `https://player.vimeo.com/video/${vm}?autoplay=1` : cur.source_url
    // our own player for HLS and direct video files; other sources show their picture inside our frame
    const kind = cur.source_type === 'file' ? 'video' : cur.source_type === 'iframe' ? 'iframe' : yt ? 'youtube' : 'hls'
    const own = kind === 'hls' || kind === 'video' // our own player: the strip goes under it
    const inner = own ? '' : stage
    body = (
      <div className="space-y-3" style={{ ['--acc' as string]: brand.accent_color }}>
        <div className={own ? `overflow-hidden bg-black ${stage}` : ''}>
          {/* the ad plays once per visit, not again when switching servers */}
          <AdGate key={slug} ad={live.ad} live brand={brand} className={inner}>
            {(o) => (
              <BrandPlayer key={src} src={src} kind={kind} brand={brand} showLogo={live.show_logo ?? true} live={kind !== 'video'}
                blockPopups={live.block_popups ?? true} autoPlay={o.autoPlay} startMuted={o.startMuted && !clicked} className={inner} />
            )}
          </AdGate>
          {own && <BrandBar brand={brand} live={kind === 'hls'} showLogo={false} />}
        </div>
        {list.length > 1 && (
          <div className="flex flex-wrap justify-center gap-2" role="tablist" aria-label="servers">
            {list.map((sv, i) => (
              <button
                key={i} type="button" role="tab" aria-selected={i === idx} onClick={() => { setActive(i); setClicked(true) }}
                className={`h-10 min-w-[104px] px-4 rounded-[10px] border text-sm font-semibold transition-colors ${
                  i === idx ? 'border-[var(--acc)] bg-[var(--acc)] text-black' : 'border-white/15 text-white/80 hover:bg-white/5'}`}
              >
                {sv.label || `${t('serverWord')} ${i + 1}`}
              </button>
            ))}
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
      <div className={`relative aspect-video w-full bg-black grid place-items-center text-center px-6 ${stage}`}>
        <div className="space-y-3">
          {ended ? <RadioTower className="w-10 h-10 mx-auto text-muted" /> : <CalendarClock className="w-10 h-10 mx-auto text-lime" />}
          <p className="text-lg font-semibold">{ended ? t('pub_liveEnded') : t('pub_liveSoon')}</p>
          {!ended && when && <p className="text-sm text-muted" dir="auto">{when}</p>}
        </div>
      </div>
    )
  }
  return <PublicShell brand={brand} embed={embed}>{body}</PublicShell>
}
