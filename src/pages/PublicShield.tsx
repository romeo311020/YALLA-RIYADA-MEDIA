import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AlertTriangle, Loader2, Maximize, ShieldCheck } from 'lucide-react'
import { getShieldLink } from '../services/shield'

export default function PublicShield() {
  const { slug = '' } = useParams()
  const [item, setItem] = useState<Awaited<ReturnType<typeof getShieldLink>>>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const frame = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    setLoading(true); setFailed(false)
    getShieldLink(slug).then(value => { if (alive) { setItem(value); setLoading(false) } })
      .catch(() => { if (alive) { setFailed(true); setLoading(false) } })
    return () => { alive = false }
  }, [slug])

  useEffect(() => { document.title = item?.title ? `${item.title} | YALLA RIYADA` : 'PLAYER SHIELD | YALLA RIYADA' }, [item?.title])

  async function fullscreen() {
    if (!frame.current) return
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await frame.current.requestFullscreen()
    } catch { /* fullscreen may be unavailable in embedded browsers */ }
  }

  if (loading) return <main className="min-h-screen bg-[#030609] grid place-items-center text-lime"><Loader2 className="w-8 h-8 animate-spin" /></main>
  if (failed || !item) return <main className="min-h-screen bg-[#030609] grid place-items-center p-5 text-white" dir="rtl"><div className="max-w-md text-center space-y-3"><AlertTriangle className="w-10 h-10 mx-auto text-amber-400" /><h1 className="font-bold text-lg">الرابط غير متاح</h1><p className="text-sm text-white/60">قد يكون الرابط محذوفًا أو متوقفًا أو حدث خطأ في الاتصال.</p></div></main>

  return <main className="min-h-screen bg-[#030609] p-0 sm:p-3 md:p-5 grid place-items-center">
    <div ref={frame} className="relative w-full max-w-[1600px] aspect-video bg-black overflow-hidden sm:rounded-xl border border-white/10 group">
      <iframe
        key={item.id}
        src={item.source_url}
        title={item.title}
        className="absolute inset-0 w-full h-full border-0 bg-black"
        sandbox="allow-scripts allow-same-origin allow-forms allow-presentation"
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
        allowFullScreen
        referrerPolicy="no-referrer"
        loading="eager"
      />
      <div className="absolute top-3 end-3 z-10 pointer-events-none flex items-center gap-1.5 rounded-full bg-black/65 border border-lime/25 px-3 py-1.5 text-[10px] text-lime font-mono">
        <ShieldCheck className="w-3.5 h-3.5" /> YR PLAYER SHIELD
      </div>
      <button type="button" onClick={fullscreen} title="تكبير الشاشة" aria-label="تكبير الشاشة" className="absolute bottom-3 end-3 z-20 w-10 h-10 rounded-lg border border-white/20 bg-black/65 text-white grid place-items-center opacity-80 hover:opacity-100 hover:border-lime/50 transition">
        <Maximize className="w-5 h-5" />
      </button>
    </div>
  </main>
}
