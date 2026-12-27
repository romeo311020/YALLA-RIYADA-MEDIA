import { useEffect, useState } from 'react'
import { Archive, FileText, Film, Image as ImageIcon, Music } from 'lucide-react'
import { useI18n } from '../contexts/I18nContext'
import {
  loadRecentActivity, loadRecentFiles, loadStats,
  type ActivityRow, type RecentFile, type Stats,
} from '../services/stats'
import { formatBytes } from '../utils/files'

const KIND_ICON: Record<string, typeof ImageIcon> = {
  image: ImageIcon, video: Film, audio: Music, document: FileText, archive: Archive,
}
const KINDS = ['image', 'video', 'audio', 'document', 'archive']

const who = (u: { full_name: string | null; email: string } | null) => u?.full_name || u?.email || '—'

function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-white/5 ${className}`} />
}

export default function Dashboard() {
  const { t, lang } = useI18n()
  const [stats, setStats] = useState<Stats | null>(null)
  const [files, setFiles] = useState<RecentFile[] | null>(null)
  const [activity, setActivity] = useState<ActivityRow[] | null>(null)
  const [error, setError] = useState(false)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    setError(false)
    Promise.all([loadStats(), loadRecentFiles(), loadRecentActivity()])
      .then(([s, f, a]) => { if (!cancelled) { setStats(s); setFiles(f); setActivity(a) } })
      .catch(() => { if (!cancelled) setError(true) })
    return () => { cancelled = true }
  }, [tick])

  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })

  if (error) {
    return (
      <div className="card p-6 text-center space-y-3">
        <p>{t('loadFailed')}</p>
        <button className="btn-ghost mx-auto" onClick={() => setTick((n) => n + 1)}>{t('retry')}</button>
      </div>
    )
  }

  const used = stats ? stats.files_bytes + stats.trash_bytes : 0
  const quota = stats?.storage_quota_bytes ?? 0
  const pct = quota ? Math.min(100, (used / quota) * 100) : 0
  const warn = stats ? pct >= stats.warn_percent : false
  const full = pct >= 100

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold">{t('navDashboard')}</h1>
      {stats && <p className="term-line" dir="ltr">files={stats.files_count} · storage={pct.toFixed(1)}% · trash={stats.trash_count}</p>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {!stats ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />) : (
          <>
            <div className="card p-4"><p className="text-sm text-muted">{t('statFiles')}</p>
              <p className="font-display font-extrabold text-3xl mt-1">{stats.files_count}</p></div>
            <div className="card p-4"><p className="text-sm text-muted">{t('statStorage')}</p>
              <p className="font-display font-extrabold text-3xl mt-1" dir="ltr">{formatBytes(used)}</p></div>
            {KINDS.slice(0, 2).map((k) => {
              const Icon = KIND_ICON[k]
              return (
                <div key={k} className="card p-4">
                  <p className="text-sm text-muted flex items-center gap-1.5"><Icon className="w-4 h-4" /> {t(`kind_${k}`)}</p>
                  <p className="font-display font-extrabold text-3xl mt-1">{stats.by_kind[k]?.count ?? 0}</p>
                </div>
              )
            })}
          </>
        )}
      </div>

      {stats && (
        <div className="grid grid-cols-3 gap-3">
          {KINDS.slice(2).map((k) => {
            const Icon = KIND_ICON[k]
            return (
              <div key={k} className="card p-4">
                <p className="text-sm text-muted flex items-center gap-1.5"><Icon className="w-4 h-4" /> {t(`kind_${k}`)}</p>
                <p className="font-display font-extrabold text-2xl mt-1">{stats.by_kind[k]?.count ?? 0}</p>
              </div>
            )
          })}
        </div>
      )}

      <div className="card p-5 space-y-3">
        <div className="flex items-center justify-between text-sm">
          <h2 className="font-semibold">{t('quotaTitle')}</h2>
          {stats && <span className="text-muted" dir="ltr">{formatBytes(used)} {t('of')} {formatBytes(quota)}</span>}
        </div>
        <div className="h-2.5 rounded-full bg-white/10 overflow-hidden" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
          <div className={`h-full rounded-full ${full ? 'bg-red-500' : warn ? 'bg-amber-400' : 'bg-lime'}`} style={{ width: `${pct}%` }} />
        </div>
        {stats && (
          <p className="text-xs text-muted" dir="ltr">
            {t('trashSize')}: {formatBytes(stats.trash_bytes)} · {t('dbSize')}: {formatBytes(stats.db_bytes)} / {formatBytes(stats.db_quota_bytes)}
          </p>
        )}
        {full && <p role="alert" className="text-sm text-red-400">{t('quotaFull')}</p>}
        {!full && warn && <p role="alert" className="text-sm text-amber-400">{t('quotaWarn')}</p>}
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="card p-5">
          <h2 className="font-semibold mb-3">{t('recentUploads')}</h2>
          {!files ? <Skeleton className="h-32" /> : files.length === 0 ? (
            <p className="text-sm text-muted">{t('noFiles')}</p>
          ) : (
            <ul className="divide-y divide-line">
              {files.map((f) => {
                const Icon = KIND_ICON[f.kind] ?? FileText
                return (
                  <li key={f.id} className="py-2.5 flex items-center gap-3">
                    <Icon className="w-4 h-4 text-lime shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm truncate" dir="auto">{f.name}</p>
                      <p className="text-xs text-muted">{t('by')} {who(f.uploader)} · {fmtDate(f.created_at)}</p>
                    </div>
                    <span className="text-xs text-muted shrink-0" dir="ltr">{formatBytes(f.size_bytes)}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="card p-5">
          <h2 className="font-semibold mb-3">{t('recentActivity')}</h2>
          {!activity ? <Skeleton className="h-32" /> : activity.length === 0 ? (
            <p className="text-sm text-muted">{t('noActivity')}</p>
          ) : (
            <ul className="divide-y divide-line">
              {activity.map((a) => (
                <li key={a.id} className="py-2.5">
                  <p className="text-sm">{t(`act_${a.action}`)}
                    {typeof a.metadata?.name === 'string' && <span className="text-muted" dir="auto"> · {a.metadata.name}</span>}
                  </p>
                  <p className="text-xs text-muted">{who(a.actor)} · {fmtDate(a.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
