import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Activity, CheckCircle2, Code2, ExternalLink, Eye, EyeOff, Link2, Loader2, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import CopyButton from '../components/CopyButton'
import { useAuth } from '../contexts/AuthContext'
import { createShieldLink, deleteShieldLink, listShieldLinks, shieldEmbedCode, shieldEmbedUrl, shieldUrl, updateShieldLink, type ShieldLink } from '../services/shield'

function validHttpUrl(value: string) {
  try { const u = new URL(value); return u.protocol === 'https:' || u.protocol === 'http:' } catch { return false }
}

export default function Shield() {
  const { profile } = useAuth()
  const [rows, setRows] = useState<ShieldLink[] | null>(null)
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)

  const load = useCallback(() => listShieldLinks().then(setRows).catch(() => setError('تعذر تحميل الروابط. تأكد من تشغيل ملف SQL الخاص بالقسم.')), [])
  useEffect(() => { void load() }, [load])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(''); setNotice('')
    const clean = url.trim()
    if (!validHttpUrl(clean)) { setError('أدخل رابط مشغل صحيح يبدأ بـ https:// أو http://'); return }
    if (new URL(clean).origin === window.location.origin) { setError('استخدم رابط المشغل الأصلي الخارجي، وليس رابطًا من نفس موقع يلا رياضة.'); return }
    setBusy(true)
    const result = await createShieldLink({ title: title.trim() || 'مشغل محمي', source_url: clean })
    setBusy(false)
    if (result) { setError('فشل الحفظ. تأكد من تشغيل SQL وأن حسابك لديه صلاحية محرر أو مدير.'); return }
    setTitle(''); setUrl(''); setNotice('تم إنشاء رابط الحماية وكود التضمين بنجاح.'); void load()
  }

  if (!profile || !['ADMIN', 'EDITOR'].includes(profile.role)) return <div className="card p-6 text-center text-muted">ليس لديك صلاحية الوصول لهذا القسم.</div>

  return <section className="space-y-6" dir="rtl">
    <header className="relative overflow-hidden rounded-2xl border border-lime/20 bg-gradient-to-br from-[#101c22] via-[#071018] to-[#030609] p-5 sm:p-7">
      <div className="absolute -left-12 -top-16 h-52 w-52 rounded-full bg-lime/10 blur-3xl" />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="grid h-14 w-14 place-items-center rounded-2xl border border-lime/30 bg-lime/10 text-lime shadow-[0_0_35px_rgba(184,255,59,.12)]"><ShieldCheck className="h-7 w-7" /></div>
          <div><p className="font-mono text-[10px] tracking-[.2em] text-lime">YR // PLAYER SHIELD</p><h1 className="mt-1 text-2xl font-black">حماية المشغلات</h1><p className="mt-1 text-xs text-white/55">أنشئ رابط مشاهدة بديل وكود Embed لمشغلاتك الخارجية.</p></div>
        </div>
        <div className="flex items-center gap-2 self-start rounded-full border border-emerald-400/20 bg-emerald-400/5 px-3 py-2 text-[11px] text-emerald-300"><Activity className="h-3.5 w-3.5" /> PLAYER SHIELD SYSTEM</div>
      </div>
    </header>

    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="card space-y-4 p-4 sm:p-6">
        <div className="flex items-center gap-2"><Plus className="h-5 w-5 text-lime" /><h2 className="font-bold">إنشاء رابط مشغل محمي</h2></div>
        <p className="text-xs leading-6 text-muted">الصق رابط صفحة المشغل الخارجية. سننشئ صفحة بديلة على نطاق يلا رياضة، بالإضافة إلى كود تضمين جاهز لموقعك.</p>
        <form onSubmit={submit} className="space-y-4">
          <label className="block space-y-2"><span className="text-sm font-semibold">اسم المشغل <span className="text-muted font-normal">(اختياري)</span></span><input className="input" value={title} onChange={e => setTitle(e.target.value)} placeholder="مثال: مشغل المباراة الرئيسية" maxLength={100} /></label>
          <label className="block space-y-2"><span className="text-sm font-semibold">رابط المشغل الأصلي</span><input className="input" dir="ltr" type="url" required value={url} onChange={e => setUrl(e.target.value)} placeholder="https://example.com/player" /></label>
          <button className="btn-primary w-full !h-12" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} إنشاء رابط الحماية وكود Embed</button>
        </form>
        {error && <p role="alert" className="rounded-lg border border-red-400/20 bg-red-400/5 p-3 text-sm text-red-300">{error}</p>}
        {notice && <p role="status" className="rounded-lg border border-lime/20 bg-lime/5 p-3 text-sm text-lime">{notice}</p>}
      </div>

      <aside className="card h-fit space-y-3 p-4">
        <div className="flex items-center gap-2 text-lime"><ShieldCheck className="h-5 w-5" /><h3 className="font-bold">ماذا توفر الحماية؟</h3></div>
        <ul className="space-y-3 text-xs leading-6 text-white/70">
          <li className="flex gap-2"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-lime" /> صفحة مشاهدة مستقلة بتصميم يلا رياضة.</li>
          <li className="flex gap-2"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-lime" /> رابط مباشر بديل وكود iframe جاهز.</li>
          <li className="flex gap-2"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-lime" /> زر تكبير المشغل وتجربة مناسبة للموبايل.</li>
        </ul>
        <p className="border-t border-line pt-3 text-[11px] leading-5 text-amber-200/75">الحماية لا تضمن إزالة الإعلانات المدمجة داخل المصدر أو تجاوز سياسات الموقع الأصلي. بعض المشغلات تمنع التضمين تمامًا.</p>
      </aside>
    </div>

    <div className="flex items-center justify-between gap-3"><div><h2 className="font-bold">روابط الحماية المنشأة</h2><p className="mt-1 text-xs text-muted">انسخ رابط المشاهدة أو كود التضمين لكل مشغل.</p></div><span className="rounded-full border border-line bg-white/5 px-3 py-1 text-xs text-muted">{rows?.length ?? 0} رابط</span></div>
    {!rows ? <div className="card p-6 text-center text-muted"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />جاري تحميل الروابط...</div> : rows.length === 0 ? <div className="card p-8 text-center"><ShieldCheck className="mx-auto mb-3 h-8 w-8 text-lime/60" /><p className="font-semibold">لا توجد روابط حماية حتى الآن</p><p className="mt-1 text-xs text-muted">أنشئ أول رابط من النموذج بالأعلى.</p></div> :
      <ul className="space-y-3">{rows.map(item => <li key={item.id} className="card overflow-hidden p-4 sm:p-5">
        <div className="flex items-start gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-lime/20 bg-lime/5 text-lime"><Link2 className="h-5 w-5" /></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{item.title}</p><span className={`rounded-full border px-2 py-0.5 text-[10px] ${item.is_active ? 'border-emerald-400/30 bg-emerald-400/5 text-emerald-300' : 'border-white/10 text-muted'}`}>{item.is_active ? 'نشط' : 'متوقف'}</span></div><p className="mt-1 truncate text-[10px] text-muted" dir="ltr">{item.source_url}</p></div></div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <div className="rounded-lg border border-line bg-black/25 p-2"><p className="mb-1 text-[10px] text-muted">رابط المشاهدة البديل</p><div className="flex items-center gap-2"><p className="min-w-0 flex-1 truncate font-mono text-[11px]" dir="ltr">{shieldUrl(item.slug)}</p><CopyButton text={shieldUrl(item.slug)} label="نسخ" /></div></div>
          <div className="rounded-lg border border-line bg-black/25 p-2"><p className="mb-1 text-[10px] text-muted">رابط Embed</p><div className="flex items-center gap-2"><p className="min-w-0 flex-1 truncate font-mono text-[11px]" dir="ltr">{shieldEmbedUrl(item.slug)}</p><CopyButton text={shieldEmbedUrl(item.slug)} label="نسخ" /></div></div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn-ghost !h-9" onClick={() => setExpanded(expanded === item.id ? null : item.id)}><Code2 className="h-4 w-4" />{expanded === item.id ? 'إخفاء كود Embed' : 'عرض كود Embed'}</button>
          <a className="btn-ghost !h-9" href={shieldUrl(item.slug)} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" />فتح</a>
          <button className="btn-ghost !h-9" onClick={() => void updateShieldLink(item.id, { is_active: !item.is_active }).then(() => load())}>{item.is_active ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}{item.is_active ? 'إيقاف' : 'تفعيل'}</button>
          <button className="btn-ghost !h-9 ms-auto text-red-300" onClick={() => { if (confirm('حذف رابط الحماية نهائيًا؟')) void deleteShieldLink(item.id).then(load) }}><Trash2 className="h-4 w-4" />حذف</button>
        </div>
        {expanded === item.id && <div className="mt-3 space-y-2"><div className="flex items-center justify-between"><p className="text-xs font-semibold text-lime">كود التضمين لموقعك</p><CopyButton text={shieldEmbedCode(item.slug)} label="نسخ كود Embed" /></div><pre dir="ltr" className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg border border-lime/15 bg-black/50 p-3 text-[11px] leading-5 text-white/75">{shieldEmbedCode(item.slug)}</pre></div>}
      </li>)}</ul>}
  </section>
}
