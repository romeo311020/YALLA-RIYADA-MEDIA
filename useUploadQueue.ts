import { useCallback, useEffect, useRef, useState } from 'react'
import type { Settings } from '../services/settings'
import type { Stats } from '../services/stats'
import { UploadError, uploadOne } from '../services/uploader'
import type { UploadItem, UploadStatus, Visibility } from '../types'

const MAX_CONCURRENT = 2
const ACTIVE: UploadStatus[] = ['checking', 'uploading', 'saving']

export interface AddOptions {
  folderId: string | null
  visibility: Visibility
  description: string
  skipDuplicates: boolean
}

export function useUploadQueue(settings: Settings | null, stats: Stats | null, onFinished: () => void) {
  const [items, setItems] = useState<UploadItem[]>([])
  const settingsRef = useRef(settings)
  const statsRef = useRef(stats)
  const finishedRef = useRef(onFinished)
  settingsRef.current = settings
  statsRef.current = stats
  finishedRef.current = onFinished
  const controllers = useRef(new Map<string, AbortController>())

  const patch = useCallback((id: string, p: Partial<UploadItem>) => {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...p } : i)))
  }, [])

  const run = useCallback(async (item: UploadItem) => {
    const ctrl = new AbortController()
    controllers.current.set(item.id, ctrl)
    const s = settingsRef.current
    try {
      if (!s) throw new UploadError('generic')
      const res = await uploadOne(
        item,
        { settings: s, stats: statsRef.current },
        { onStatus: (st) => patch(item.id, { status: st }), onProgress: (p) => patch(item.id, { progress: p }) },
        ctrl.signal,
      )
      patch(item.id, res === 'duplicate' ? { status: 'duplicate' } : { status: 'done', progress: 100 })
    } catch (e) {
      if (ctrl.signal.aborted || (e instanceof UploadError && e.code === 'cancelled')) {
        patch(item.id, { status: 'cancelled' })
      } else if (e instanceof UploadError) {
        patch(item.id, { status: 'error', error: e.code, detail: e.detail })
      } else {
        patch(item.id, { status: 'error', error: 'generic', detail: e instanceof Error ? e.message : undefined })
      }
    } finally {
      controllers.current.delete(item.id)
      finishedRef.current()
    }
  }, [patch])

  // start queued items while there is room (max 2 at a time)
  useEffect(() => {
    const active = items.filter((i) => ACTIVE.includes(i.status)).length
    const room = MAX_CONCURRENT - active
    if (room <= 0) return
    const next = items.filter((i) => i.status === 'queued').slice(0, room)
    if (next.length === 0) return
    const ids = new Set(next.map((n) => n.id))
    setItems((prev) => prev.map((i) => (ids.has(i.id) ? { ...i, status: 'checking' } : i)))
    next.forEach((n) => { void run(n) })
  }, [items, run])

  const add = useCallback((files: File[], o: AddOptions) => {
    setItems((prev) => [
      ...prev,
      ...files.map((file) => ({ id: crypto.randomUUID(), file, status: 'queued' as const, progress: 0, ...o })),
    ])
  }, [])

  const cancel = useCallback((id: string) => {
    const c = controllers.current.get(id)
    if (c) c.abort()
    else patch(id, { status: 'cancelled' })
  }, [patch])

  const retry = useCallback((id: string) => {
    patch(id, { status: 'queued', progress: 0, error: undefined, detail: undefined })
  }, [patch])

  const forceUpload = useCallback((id: string) => {
    patch(id, { status: 'queued', progress: 0, force: true })
  }, [patch])

  const clearFinished = useCallback(() => {
    setItems((prev) => prev.filter((i) => !['done', 'cancelled', 'duplicate'].includes(i.status)))
  }, [])

  return { items, add, cancel, retry, forceUpload, clearFinished }
}
