import { useCallback, useEffect, useState, type DragEvent } from 'react'
import {
  AlertTriangle, Archive, CheckCircle2, Copy, FileText, Film, FolderPlus, Image as ImageIcon,
  Loader2, Music, RotateCcw, UploadCloud, X,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { useUploadQueue } from '../hooks/useUploadQueue'
import { createFolder, listFolders, type Folder } from '../services/folders'
import { loadSettings, type Settings } from '../services/settings'
import { loadStats, type Stats } from '../services/stats'
import type { UploadItem, Visibility } from '../types'
import { RULES, formatBytes, getExt } from '../utils/files'

const KIND_ICON = { image: ImageIcon, video: Film, audio: Music, document: FileText, archive: Archive }

export default function UploadCenter() {
  const { t } = useI18n()
  const { profile } = useAuth()
  const [settings, setSettings] = useState<Settings | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)
  const [folders, setFolders] = useState<Folder[]>([])
  const [loadError, setLoadError] = useState(false)
  const [folderId, setFolderId] = useState('')
  const [visibility, setVisibility] = useState<Visibility>('private')
  const [skipDup, setSkipDup] = useState(true)
  const [description, setDescription] = useState('')
  const [newFolder, setNewFolder] = useState<string | null>(null)
  const [folderMsg, setFolderMsg] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)

  const refreshStats = useCallback(() => { loadStats().then(setStats).catch(() => undefined) }, [])

  useEffect(() => {
    let cancelled = false
    Promise.all([loadSettings(), loadStats(), listFolders()])
      .then(([s, st, f]) => {
        if (cancelled) return
        setSettings(s); setStats(st); setFolders(f); setVisibility(s.default_visibility)
      })
      .catch(() => { if (!cancelled) setLoadError(true) })
    return () => { cancelled = true }
  }, [])

  const queue = useUploadQueue(settings, stats, refreshStats)
  const canUpload = profile?.role === 'ADMIN' || profile?.role === 'EDITOR'

  if (loadError) return <div className="card p-6 text-center">{t('loadFailed')}</div>
  if (!settings || !stats) return <div className="card p-6 text-center text-muted">{t('loading')}</div>

  const used = stats.files_bytes + stats.trash_bytes
  const pct = stats.storage_quota_bytes ? (used / stats.storage_quota_bytes) * 100 : 0
  const full = pct >= 100
  const warn = pct >= settings.quota_warn_percent
  const disabled = !canUpload || full

  function addFiles(list: FileList | File[]) {
    const files = Array.from(list)
    if (disabled || files.length === 0) return
    queue.add(files, { folderId: folderId || null, visibility, description, skipDuplicates: skipDup })
  }

  function onDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault()
    setDragOver(false)
    addFiles(e.dataTransfer.files)
  }

  async function addFolder() {
    const name = (newFolder ?? '').trim()
    if (!name) return
    const res = await createFolder(name)
    if (res.error) { setFolderMsg(res.error === 'exists' ? t('err_exists') : t(`err_${res.error}`)); return }
    setFolders(await listFolders())
    if (res.id) setFolderId(res.id)
    setNewFolder(null)
    setFolderMsg(null)
  }

  const accept = settings.allowed_extensions.map((e) => `.${e}`).join(',')

  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold">{t('uploadTitle')}</h1>

      {!canUpload && <p role="alert" className="card p-4 text-sm text-amber-400">{t('viewerNoUpload')}</p>}
      {full && <p role="alert" className="card p-4 text-sm text-red-400">{t('quotaFull')}</p>}
      {!full && warn && <p role="alert" className="card p-4 text-sm text-amber-400">{t('quotaWarn')}</p>}

      <div className="card p-5 grid md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="folder" className="text-sm text-muted">{t('folder')}</label>
          <div className="flex gap-2">
            <select id="folder" className="input" value={folderId} onChange={(e) => setFolderId(e.target.value)}>
              <option value="">{t('noFolder')}</option>
              {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
            <button type="button" className="btn-ghost h-11 shrink-0" onClick={() => setNewFolder(newFolder === null ? '' : null)}
              aria-label={t('newFolder')} title={t('newFolder')}><FolderPlus className="w-4 h-4" /></button>
          </div>
          {newFolder !== null && (
            <div className="flex gap-2 pt-1">
              <input className="input" placeholder={t('folderName')} value={newFolder} maxLength={120}
                onChange={(e) => setNewFolder(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void addFolder() }} />
              <button type="button" className="btn-primary shrink-0" onClick={() => void addFolder()}>{t('create')}</button>
            </div>
          )}
          {folderMsg && <p role="alert" className="text-xs text-red-400">{folderMsg}</p>}
        </div>

        <div className="space-y-1.5">
          <span className="text-sm text-muted">{t('visibility')}</span>
          <div className="flex gap-2" role="radiogroup" aria-label={t('visibility')}>
            {(['public', 'private'] as Visibility[]).map((v) => (
              <button key={v} type="button" role="radio" aria-checked={visibility === v} onClick={() => setVisibility(v)}
                className={`h-11 flex-1 rounded-lg border text-sm transition-colors ${
                  visibility === v ? 'border-lime bg-lime/10 text-lime' : 'border-line text-white/70 hover:bg-white/5'}`}>
                {t(`vis_${v}`)}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted">{t('visHint')}</p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="desc" className="text-sm text-muted">{t('description')}</label>
          <input id="desc" className="input" value={description} maxLength={500} onChange={(e) => setDescription(e.target.value)} />
        </div>

        <label className="flex items-center gap-2 text-sm self-end h-11 cursor-pointer">
          <input type="checkbox" className="w-4 h-4 accent-[#B8FF3B]" checked={skipDup} onChange={(e) => setSkipDup(e.target.checked)} />
          {t('skipDup')}
        </label>
      </div>

      <label
        onDragOver={(e) => { e.preventDefault(); if (!disabled) setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`block rounded-card border-2 border-dashed p-8 text-center transition-colors ${
          disabled ? 'opacity-50 cursor-not-allowed border-line'
            : dragOver ? 'border-lime bg-lime/5 cursor-pointer' : 'border-line hover:border-lime/50 cursor-pointer'}`}
      >
        <input type="file" multiple accept={accept} disabled={disabled} className="sr-only"
          onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = '' }} />
        <UploadCloud className="w-9 h-9 mx-auto text-lime" />
        <p className="mt-3 font-semibold">{t('dropHere')}</p>
        <p className="text-sm text-muted mt-1">{t('dropHint')} <span dir="ltr">{formatBytes(settings.max_file_size_bytes)}</span></p>
      </label>

      {queue.items.length > 0 && (
        <div className="card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">{t('queue')}</h2>
            <button type="button" className="btn-ghost" onClick={queue.clearFinished}>{t('clearDone')}</button>
          </div>
          <ul className="divide-y divide-line">
            {queue.items.map((it) => (
              <Row key={it.id} it={it} t={t}
                onCancel={() => queue.cancel(it.id)} onRetry={() => queue.retry(it.id)} onForce={() => queue.forceUpload(it.id)} />
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

function Row({ it, t, onCancel, onRetry, onForce }: {
  it: UploadItem; t: (k: string) => string; onCancel: () => void; onRetry: () => void; onForce: () => void
}) {
  const kind = RULES[getExt(it.file.name)]?.kind ?? 'document'
  const Icon = KIND_ICON[kind]
  const active = ['checking', 'uploading', 'saving'].includes(it.status)
  const cancellable = active || it.status === 'queued'
  const tone =
    it.status === 'done' ? 'text-lime' : it.status === 'error' ? 'text-red-400'
      : it.status === 'duplicate' ? 'text-amber-400' : 'text-muted'

  return (
    <li className="py-3 space-y-2">
      <div className="flex items-center gap-3">
        <Icon className="w-4 h-4 text-lime shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-sm truncate" dir="auto">{it.file.name}</p>
          <p className="text-xs text-muted" dir="ltr">{formatBytes(it.file.size)}</p>
        </div>
        <span className={`text-xs flex items-center gap-1.5 shrink-0 ${tone}`}>
          {active && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {it.status === 'done' && <CheckCircle2 className="w-3.5 h-3.5" />}
          {it.status === 'error' && <AlertTriangle className="w-3.5 h-3.5" />}
          {it.status === 'duplicate' && <Copy className="w-3.5 h-3.5" />}
          {t(`st_${it.status}`)}{it.status === 'uploading' ? ` ${it.progress}%` : ''}
        </span>
        {cancellable && (
          <button type="button" className="btn-ghost !h-8 !px-2" onClick={onCancel} aria-label={t('cancel')} title={t('cancel')}>
            <X className="w-4 h-4" />
          </button>
        )}
        {(it.status === 'error' || it.status === 'cancelled') && (
          <button type="button" className="btn-ghost !h-8 !px-2" onClick={onRetry} aria-label={t('retry')} title={t('retry')}>
            <RotateCcw className="w-4 h-4" />
          </button>
        )}
        {it.status === 'duplicate' && (
          <button type="button" className="btn-ghost !h-8" onClick={onForce}>{t('uploadAnyway')}</button>
        )}
      </div>
      {(it.status === 'uploading' || it.status === 'saving') && (
        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div className="h-full bg-lime transition-all" style={{ width: `${it.status === 'saving' ? 100 : it.progress}%` }} />
        </div>
      )}
      {it.status === 'error' && it.error && (
        <p className="text-xs text-red-400" title={it.detail}>{t(`err_${it.error}`)}</p>
      )}
    </li>
  )
}
