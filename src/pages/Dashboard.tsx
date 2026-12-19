import { CheckCircle2, XCircle } from 'lucide-react'
import { useI18n } from '../contexts/I18nContext'
import { isSupabaseConfigured } from '../services/supabase'

// Phase 2 shell: real statistics arrive in Phase 7 once the schema exists.
export default function Dashboard() {
  const { t } = useI18n()
  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold">{t('dashboard')}</h1>
      <div className="card p-5 flex items-center gap-3">
        {isSupabaseConfigured
          ? <CheckCircle2 className="w-5 h-5 text-lime" />
          : <XCircle className="w-5 h-5 text-red-400" />}
        <div>
          <p className="text-sm text-muted">{t('setupStatus')}</p>
          <p className="font-semibold">{isSupabaseConfigured ? t('connected') : t('disconnected')}</p>
        </div>
      </div>
    </section>
  )
}
