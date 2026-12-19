import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Lang } from '../types'

const dict = {
  ar: {
    brand: 'يلا رياضة ميديا',
    signIn: 'تسجيل الدخول',
    email: 'البريد الإلكتروني',
    password: 'كلمة المرور',
    signingIn: 'جارٍ الدخول…',
    signOut: 'تسجيل الخروج',
    dashboard: 'لوحة التحكم',
    invalidEmail: 'أدخل بريدًا إلكترونيًا صحيحًا',
    shortPassword: 'كلمة المرور لا تقل عن 8 أحرف',
    loginFailed: 'بيانات الدخول غير صحيحة',
    noPublicSignup: 'التسجيل غير متاح. الدخول بدعوة من المسؤول فقط.',
    notConfigured: 'لم يتم ربط Supabase بعد. أضف المفاتيح في ملف .env ثم أعد التشغيل.',
    setupStatus: 'حالة الإعداد',
    connected: 'متصل بـ Supabase',
    disconnected: 'غير متصل بـ Supabase',
    language: 'English',
  },
  en: {
    brand: 'YALLA RIYADA MEDIA',
    signIn: 'Sign in',
    email: 'Email',
    password: 'Password',
    signingIn: 'Signing in…',
    signOut: 'Sign out',
    dashboard: 'Dashboard',
    invalidEmail: 'Enter a valid email address',
    shortPassword: 'Password must be at least 8 characters',
    loginFailed: 'Invalid login credentials',
    noPublicSignup: 'Sign-up is disabled. Access is by admin invitation only.',
    notConfigured: 'Supabase is not connected yet. Add the keys to .env and restart.',
    setupStatus: 'Setup status',
    connected: 'Connected to Supabase',
    disconnected: 'Not connected to Supabase',
    language: 'العربية',
  },
} as const

type Key = keyof typeof dict.ar
type Ctx = { lang: Lang; t: (k: Key) => string; toggle: () => void }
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
    t: (k) => dict[lang][k],
    toggle: () => setLang((l) => (l === 'ar' ? 'en' : 'ar')),
  }
  return <I18n.Provider value={value}>{children}</I18n.Provider>
}

export function useI18n() {
  const c = useContext(I18n)
  if (!c) throw new Error('useI18n must be used inside I18nProvider')
  return c
}
