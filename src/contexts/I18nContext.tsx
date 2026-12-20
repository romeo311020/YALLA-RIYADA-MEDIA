import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Lang } from '../types'
import { ar5, en5 } from '../i18n/phase5'
import { ar6, en6 } from '../i18n/phase6'

type Dict = Record<string, string>

const ar: Dict = {
  brand: 'يلا رياضة ميديا',
  signIn: 'تسجيل الدخول', email: 'البريد الإلكتروني', password: 'كلمة المرور', signingIn: 'جارٍ الدخول…',
  signOut: 'تسجيل الخروج', language: 'English',
  invalidEmail: 'أدخل بريدًا إلكترونيًا صحيحًا', shortPassword: 'كلمة المرور لا تقل عن 8 أحرف',
  loginFailed: 'بيانات الدخول غير صحيحة',
  noPublicSignup: 'التسجيل غير متاح. الدخول بدعوة من المسؤول فقط.',
  notConfigured: 'لم يتم ربط Supabase بعد. أضف المفاتيح في ملف .env ثم أعد التشغيل.',
  navDashboard: 'لوحة التحكم', navUpload: 'مركز الرفع',
  loading: 'جارٍ التحميل…', loadFailed: 'تعذر تحميل البيانات', retry: 'إعادة المحاولة', cancel: 'إلغاء',
  role_ADMIN: 'مسؤول', role_EDITOR: 'محرر', role_VIEWER: 'مشاهد',
  pendingTitle: 'حسابك بانتظار التفعيل', pendingBody: 'اطلب من المسؤول تفعيل حسابك ثم أعد تحميل الصفحة.',
  statFiles: 'إجمالي الملفات', statStorage: 'التخزين المستخدم',
  kind_image: 'الصور', kind_video: 'الفيديو', kind_audio: 'الصوتيات', kind_document: 'المستندات', kind_archive: 'الأرشيفات',
  recentUploads: 'آخر الملفات المرفوعة', recentActivity: 'آخر النشاط',
  noFiles: 'لا توجد ملفات بعد. ابدأ من مركز الرفع.', noActivity: 'لا يوجد نشاط بعد.',
  quotaTitle: 'حصة التخزين', of: 'من',
  quotaWarn: 'اقتربت من حد التخزين المجاني. احذف ملفات غير ضرورية أو افرغ السلة.',
  quotaFull: 'مساحة التخزين ممتلئة، تم إيقاف الرفع. الملفات الحالية محفوظة.',
  by: 'بواسطة', dbSize: 'حجم قاعدة البيانات', trashSize: 'في السلة',
  act_upload: 'رفع ملف', act_trash: 'نقل إلى السلة', act_restore: 'استرجاع ملف', act_rename: 'إعادة تسمية',
  act_move: 'نقل ملف', act_delete_permanent: 'حذف نهائي', act_login: 'تسجيل دخول', act_role_change: 'تغيير صلاحية',
  act_team_invite: 'دعوة عضو', act_settings_change: 'تغيير إعدادات', act_account_status_change: 'تغيير حالة حساب',
  uploadTitle: 'مركز الرفع', dropHere: 'اسحب الملفات هنا أو اضغط للاختيار',
  dropHint: 'صور، فيديو، صوت، مستندات. الحد الأقصى للملف:',
  folder: 'المجلد', noFolder: 'بدون مجلد (الرئيسية)', newFolder: 'مجلد جديد', folderName: 'اسم المجلد', create: 'إنشاء',
  visibility: 'الظهور', vis_public: 'عام', vis_private: 'خاص',
  visHint: 'العام: رابط مباشر يصلح للموقع. الخاص: داخلي بروابط مؤقتة. المستندات والأرشيفات تُرفع كخاصة دائمًا.',
  skipDup: 'تخطي الملفات المكررة', description: 'وصف اختياري',
  queue: 'قائمة الرفع', clearDone: 'مسح المكتمل',
  st_queued: 'في الانتظار', st_checking: 'جارٍ الفحص', st_uploading: 'جارٍ الرفع', st_saving: 'جارٍ الحفظ',
  st_done: 'تم الرفع', st_error: 'فشل', st_cancelled: 'أُلغي', st_duplicate: 'مكرر (لم يُرفع)',
  uploadAnyway: 'ارفع على أي حال',
  err_type: 'نوع الملف غير مسموح', err_size: 'حجم الملف غير مقبول أو أكبر من الحد', err_mime: 'محتوى الملف لا يطابق امتداده',
  err_unsafe: 'ملف غير آمن', err_quota: 'مساحة التخزين غير كافية', err_perm: 'ليس لديك صلاحية الرفع',
  err_generic: 'حدث خطأ أثناء الرفع', err_exists: 'اسم المجلد موجود بالفعل',
  viewerNoUpload: 'حسابك للقراءة فقط ولا يمكنه رفع الملفات.',
}

const en: Dict = {
  brand: 'YALLA RIYADA MEDIA',
  signIn: 'Sign in', email: 'Email', password: 'Password', signingIn: 'Signing in…',
  signOut: 'Sign out', language: 'العربية',
  invalidEmail: 'Enter a valid email address', shortPassword: 'Password must be at least 8 characters',
  loginFailed: 'Invalid login credentials',
  noPublicSignup: 'Sign-up is disabled. Access is by admin invitation only.',
  notConfigured: 'Supabase is not connected yet. Add the keys to .env and restart.',
  navDashboard: 'Dashboard', navUpload: 'Upload Center',
  loading: 'Loading…', loadFailed: 'Could not load data', retry: 'Retry', cancel: 'Cancel',
  role_ADMIN: 'Admin', role_EDITOR: 'Editor', role_VIEWER: 'Viewer',
  pendingTitle: 'Your account is awaiting activation', pendingBody: 'Ask an administrator to activate your account, then reload the page.',
  statFiles: 'Total files', statStorage: 'Storage used',
  kind_image: 'Images', kind_video: 'Videos', kind_audio: 'Audio', kind_document: 'Documents', kind_archive: 'Archives',
  recentUploads: 'Recent uploads', recentActivity: 'Recent activity',
  noFiles: 'No files yet. Start from the Upload Center.', noActivity: 'No activity yet.',
  quotaTitle: 'Storage quota', of: 'of',
  quotaWarn: 'You are close to the free storage limit. Delete unneeded files or empty the trash.',
  quotaFull: 'Storage is full and uploads are paused. Existing files are safe.',
  by: 'by', dbSize: 'Database size', trashSize: 'In trash',
  act_upload: 'Uploaded a file', act_trash: 'Moved to trash', act_restore: 'Restored a file', act_rename: 'Renamed',
  act_move: 'Moved a file', act_delete_permanent: 'Deleted permanently', act_login: 'Signed in', act_role_change: 'Role changed',
  act_team_invite: 'Invited a member', act_settings_change: 'Settings changed', act_account_status_change: 'Account status changed',
  uploadTitle: 'Upload Center', dropHere: 'Drag files here or click to choose',
  dropHint: 'Images, video, audio, documents. Max file size:',
  folder: 'Folder', noFolder: 'No folder (root)', newFolder: 'New folder', folderName: 'Folder name', create: 'Create',
  visibility: 'Visibility', vis_public: 'Public', vis_private: 'Private',
  visHint: 'Public: direct link, good for the website. Private: internal, temporary links. Documents and archives are always private.',
  skipDup: 'Skip duplicate files', description: 'Optional description',
  queue: 'Upload queue', clearDone: 'Clear finished',
  st_queued: 'Queued', st_checking: 'Checking', st_uploading: 'Uploading', st_saving: 'Saving',
  st_done: 'Uploaded', st_error: 'Failed', st_cancelled: 'Cancelled', st_duplicate: 'Duplicate (not uploaded)',
  uploadAnyway: 'Upload anyway',
  err_type: 'File type not allowed', err_size: 'File size is invalid or over the limit', err_mime: 'File content does not match its extension',
  err_unsafe: 'Unsafe file', err_quota: 'Not enough storage space', err_perm: 'You do not have permission to upload',
  err_generic: 'An error occurred during upload', err_exists: 'A folder with this name already exists',
  viewerNoUpload: 'Your account is read-only and cannot upload files.',
}

const dict: Record<Lang, Dict> = { ar: { ...ar, ...ar5, ...ar6 }, en: { ...en, ...en5, ...en6 } }

type Ctx = { lang: Lang; t: (k: string) => string; toggle: () => void }
const I18n = createContext<Ctx | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    try { return (localStorage.getItem('yr-lang') as Lang) || 'ar' } catch { return 'ar' }
  })
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    try { localStorage.setItem('yr-lang', lang) } catch { /* storage unavailable */ }
  }, [lang])
  const value: Ctx = {
    lang,
    t: (k) => dict[lang][k] ?? dict.ar[k] ?? k,
    toggle: () => setLang((l) => (l === 'ar' ? 'en' : 'ar')),
  }
  return <I18n.Provider value={value}>{children}</I18n.Provider>
}

export function useI18n() {
  const c = useContext(I18n)
  if (!c) throw new Error('useI18n must be used inside I18nProvider')
  return c
}
