import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ExternalLink, Eye, EyeOff, Link2, Loader2, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import CopyButton from '../components/CopyButton'
import { useAuth } from '../contexts/AuthContext'
import { createShieldLink, deleteShieldLink, listShieldLinks, shieldUrl, updateShieldLink, type ShieldLink } from '../services/shield'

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

  const load = useCallback(() => listShieldLinks().then(setRows).catch(() => setError('تعذر تحميل الروابط. تأكد من تشغيل ملف SQL الخاص بالقسم.')), [])
  useEffect(() => { void load() }, [load])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(''); setNotice('')
    if (!validHttpUrl(url.trim())) { setError('أدخل رابط مشغل صحيح يبدأ بـ https:// أو http://'); return }
    if (new URL(url.trim()).origin === window.location.origin) { setError('استخدم رابط المشغل الأصلي الخارجي، وليس رابطًا من نفس موقع يلا رياضة.'); return }
    setBusy(true)
    const result = await createShieldLink({ title: title.trim() || 'مشغل محمي', source_url: url.trim() })
    setBusy(false)
    if (result) { setError('فشل الحفظ. تأكد من تشغيل SQL وأن حسابك لديه صلاحية محرر أو مدير.'); return }
    setTitle(''); setUrl(''); setNotice('تم إنشاء رابط الحماية.'); void load()
  }

  if (!profile || !['ADMIN', 'EDITOR'].includes(profile.role)) return <div className="card p-6 text-center text-muted">ليس لديك صلاحية الوصول لهذا القسم.</div>

  return <section className="space-y-5" dir="rtl">
    <div className="flex items-center gap-3">
      <div className="w-12 h-12 rounded-xl grid place-items-center bg-lime/10 border border-lime/25 text-lime"><ShieldCheck className="w-6 h-6" /></div>
      <div><h1 className="text-2xl font-bold">حماية المشغلات</h1><p className="text-xs text-muted font-mono" dir="ltr">PLAYER SHIELD // POPUP PROTECTION</p></div>
    </div>
    <div className="card p-4 sm:p-5 space-y-3">
      <p className="text-sm text-muted">أضف رابط مشغل خارجي لإنشاء رابط بديل من يلا رياضة، مع تقييد النوافذ المنبثقة ومحاولات فتح صفحات خارج المشغل.</p>
      <form onSubmit={submit} className="space-y-3">
        <label className="block space-y-1.5"><span className="text-sm text-muted">اسم المشغل (اختياري)</span><input className="input" value={title} onChange={e => setTitle(e.target.value)} placeholder="مثال: مشغل المباراة" maxLength={100} /></label>
        <label className="block space-y-1.5"><span className="text-sm text-muted">رابط المشغل</span><input className="input" dir="ltr" type="url" required value={url} onChange={e => setUrl(e.target.value)} placeholder="https://example.com/player" /></label>
        <button className="btn-primary w-full" disabled={busy}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} إنشاء رابط محمي</button>
      </form>
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      {notice && <p role="status" className="text-sm text-lime">{notice}</p>}
    </div>
    <div className="flex items-center justify-between"><h2 className="font-semibold">روابط الحماية</h2><span className="text-xs text-muted">{rows?.length ?? 0} رابط</span></div>
    {!rows ? <div className="card p-6 text-center text-muted">جاري التحميل...</div> : rows.length === 0 ? <div className="card p-6 text-center text-muted">لم تضف روابط بعد.</div> :
      <ul className="space-y-3">{rows.map(item => <li key={item.id} className="card p-4 space-y-3">
        <div className="flex items-start gap-3"><div className="w-9 h-9 shrink-0 rounded-lg bg-lime/10 text-lime grid place-items-center"><Link2 className="w-4 h-4" /></div><div className="min-w-0 flex-1"><p className="font-medium truncate">{item.title}</p><p className="text-xs text-muted font-mono" dir="ltr">{item.slug}</p></div><span className={`text-xs rounded-md border px-2 py-1 ${item.is_active ? 'text-lime border-lime/30' : 'text-muted border-line'}`}>{item.is_active ? 'نشط' : 'متوقف'}</span></div>
        <div className="rounded-lg bg-black/25 border border-line p-2 flex items-center gap-2"><p className="text-xs truncate flex-1 font-mono" dir="ltr">{shieldUrl(item.slug)}</p><CopyButton text={shieldUrl(item.slug)} label="نسخ الرابط" /></div>
        <div className="flex flex-wrap gap-2">
          <a className="btn-ghost !h-9" href={shieldUrl(item.slug)} target="_blank" rel="noopener noreferrer"><ExternalLink className="w-4 h-4" /> فتح</a>
          <button className="btn-ghost !h-9" onClick={() => void updateShieldLink(item.id, { is_active: !item.is_active }).then(() => load())}>{item.is_active ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}{item.is_active ? 'إيقاف' : 'تفعيل'}</button>
          <button className="btn-ghost !h-9 text-red-400 ms-auto" onClick={() => { if (confirm('حذف رابط الحماية نهائيًا؟')) void deleteShieldLink(item.id).then(load) }}><Trash2 className="w-4 h-4" /> حذف</button>
        </div>
      </li>)}</ul>}
    <div className="card p-4 text-xs text-muted leading-6">الحماية تمنع النوافذ المنبثقة ومحاولات فتح تبويبات أو الانتقال خارج إطار المشغل قدر الإمكان. لا يمكنها إزالة إعلان مدمج داخل فيديو أو صفحة المشغل نفسها، ولا تتجاوز قيود الوصول أو الاشتراك الخاصة بالمصدر.</div>
  </section>
}
