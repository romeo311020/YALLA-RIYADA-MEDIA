import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AlertTriangle, Loader2, Maximize, ShieldCheck } from 'lucide-react'
import { getShieldLink } from '../services/shield'

export default function PublicShield({ embed = false }: { embed?: boolean }) {
  const { slug = '' } = useParams()
  const [item, setItem] = useState<Awaited<ReturnType<typeof getShieldLink>>>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const frame = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    setLoading(true); setFailed(false)
    getShieldLink(slug).then(value => { if (alive) { setItem(value); setLoading(false); setFailed(!value) } })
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
  if (failed || !item) return <main className="min-h-screen bg-[#030609] grid place-items-center p-5 text-white" dir="rtl"><div className="max-w-md rounded-2xl border border-white/10 bg-white/[.03] p-7 text-center space-y-3"><AlertTriangle className="w-10 h-10 mx-auto text-amber-400" /><h1 className="font-bold text-lg">رابط المشغل غير متاح</h1><p className="text-sm leading-6 text-white/60">تأكد من تشغيل جدول PLAYER SHIELD في Supabase، وأن الرابط صحيح ونشط، ثم جرّب مرة أخرى.</p></div></main>

  return <main className={`${embed ? 'min-h-0 w-full h-full' : 'min-h-screen p-0 sm:p-4 md:p-6'} bg-[#030609] grid place-items-center`}>
    <div ref={frame} className={`relative w-full ${embed ? 'h-full min-h-[180px]' : 'max-w-[1600px] aspect-video'} bg-black overflow-hidden ${embed ? '' : 'sm:rounded-2xl border border-white/10 shadow-[0_25px_90px_rgba(0,0,0,.55)]'} group`}>
      <iframe
        key={item.id}
        src={item.source_url}
        title={item.title}
        className="absolute inset-0 w-full h-full border-0 bg-black"
        sandbox="allow-scripts allow-same-origin allow-forms allow-presentation"
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        loading="eager"
      />
      {!embed && <div className="absolute top-3 start-3 z-10 pointer-events-none flex items-center gap-2 rounded-full border border-lime/25 bg-black/75 px-3 py-2 text-[10px] font-bold tracking-wider text-lime shadow-lg"><ShieldCheck className="h-4 w-4" /> YALLA RIYADA // PLAYER SHIELD</div>}
      <button type="button" onClick={fullscreen} title="تكبير الشاشة" aria-label="تكبير الشاشة" className={`absolute bottom-3 end-3 z-20 grid h-10 w-10 place-items-center rounded-xl border border-white/20 bg-black/75 text-white opacity-80 transition hover:border-lime/60 hover:text-lime hover:opacity-100 ${embed ? 'opacity-0 group-hover:opacity-100 focus:opacity-100' : ''}`}>
        <Maximize className="h-5 w-5" />
      </button>
    </div>
  </main>
}
