import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { CalendarClock, FileQuestion, Loader2, RadioTower } from 'lucide-react'
import BrandPlayer from '../components/player/BrandPlayer'
import PublicShell from '../components/player/PublicShell'
import { useI18n } from '../contexts/I18nContext'
import { DEFAULT_BRAND, loadBrand, type Brand } from '../services/brand'
import { getLive, youtubeId, type PublicLive } from '../services/live'

export default function PublicLivePage({ embed = false }: { embed?: boolean }) {
  const { slug = '' } = useParams()
  const { t, lang } = useI18n()
  const [brand, setBrand] = useState<Brand>(DEFAULT_BRAND)
  const [live, setLive] = useState<PublicLive | null>(null)
  const lastSrc = useRef<string | null>(null)

  useEffect(() => { void loadBrand().then(setBrand).catch(() => undefined) }, [])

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
    body = <div className="card p-8 max-w-sm mx-auto text-center space-y-3"><FileQuestion className="w-9 h-9 mx-auto text-amber-400" /><p>{t('pub_notFound')}</p></div>
  } else if (live.live_status === 'live' && live.source_url) {
    const yt = live.source_type === 'youtube' ? youtubeId(live.source_url) : null
    const src = yt ? `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0&modestbranding=1&playsinline=1` : live.source_url
    lastSrc.current = src
    body = (
      <div className="w-full space-y-3">
        <BrandPlayer key={src} src={src} kind={live.source_type === 'iframe' ? 'iframe' : yt ? 'youtube' : 'hls'} brand={brand} showLogo={live.show_logo ?? true}
          live autoPlay title={embed ? live.title : undefined} />
        {!embed && <>
          <h1 className="text-xl font-bold" dir="auto">{live.title}</h1>
          {live.description && <p className="text-sm text-muted whitespace-pre-line" dir="auto">{live.description}</p>}
        </>}
      </div>
    )
  } else {
    const ended = live.live_status === 'ended'
    const when = live.scheduled_at
      ? new Date(live.scheduled_at).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'full', timeStyle: 'short' })
      : null
    body = (
      <div className="card p-8 max-w-md mx-auto text-center space-y-3">
        {ended ? <RadioTower className="w-9 h-9 mx-auto text-muted" /> : <CalendarClock className="w-9 h-9 mx-auto text-lime" />}
        <h1 className="text-lg font-bold" dir="auto">{live.title}</h1>
        <p className="text-sm text-muted">{ended ? t('pub_liveEnded') : t('pub_liveSoon')}</p>
        {!ended && when && <p className="text-sm" dir="auto">{when}</p>}
      </div>
    )
  }
  return <PublicShell brand={brand} embed={embed}>{body}</PublicShell>
}
