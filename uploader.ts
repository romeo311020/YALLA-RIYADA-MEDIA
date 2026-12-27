import { Upload } from 'tus-js-client'
import { client, supabaseAnonKey, supabaseUrl } from './supabase'
import type { Settings } from './settings'
import type { Stats } from './stats'
import type { UploadItem, UploadStatus } from '../types'
import {
  RULES, getExt, hasBlockedSegment, probeImage, probeMedia, sanitizeSvg, sha256Hex, sniff, type Probe,
} from '../utils/files'

export type UploadErrorCode = 'type' | 'size' | 'mime' | 'unsafe' | 'quota' | 'perm' | 'generic' | 'cancelled'

export class UploadError extends Error {
  code: UploadErrorCode
  detail?: string
  constructor(code: UploadErrorCode, detail?: string) {
    super(code)
    this.code = code
    this.detail = detail
  }
}

interface Hooks {
  onStatus: (s: UploadStatus) => void
  onProgress: (pct: number) => void
}

function throwIfAborted(signal: AbortSignal) {
  if (signal.aborted) throw new UploadError('cancelled')
}

function tusUpload(
  blob: Blob, bucket: string, path: string, contentType: string,
  onProgress: (pct: number) => void, signal: AbortSignal, token: string,
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const upload = new Upload(blob, {
      endpoint: `${supabaseUrl}/storage/v1/upload/resumable`,
      retryDelays: [0, 3000, 5000, 10000],
      headers: { authorization: `Bearer ${token}`, apikey: supabaseAnonKey, 'x-upsert': 'false' },
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      metadata: { bucketName: bucket, objectName: path, contentType, cacheControl: '3600' },
      chunkSize: 6 * 1024 * 1024, // required by Supabase resumable uploads
      onError: (err) => {
        const status = (err as { originalResponse?: { getStatus: () => number } }).originalResponse?.getStatus?.()
        if (status === 401 || status === 403) reject(new UploadError('perm'))
        else if (status === 413) reject(new UploadError('size'))
        else reject(new UploadError('generic', err.message))
      },
      onProgress: (sent, total) => onProgress(total ? Math.round((sent / total) * 100) : 0),
      onSuccess: () => resolve(),
    })
    signal.addEventListener(
      'abort',
      () => { void upload.abort(true); reject(new UploadError('cancelled')) },
      { once: true },
    )
    upload.start()
  })
}

/**
 * Full pipeline for one file: validate -> (sanitize) -> hash -> duplicate check -> probe -> upload -> save metadata.
 * Success is only reported after Supabase Storage AND the database row both confirm.
 */
export async function uploadOne(
  item: UploadItem,
  ctx: { settings: Settings; stats: Stats | null },
  hooks: Hooks,
  signal: AbortSignal,
): Promise<'done' | 'duplicate'> {
  const { file } = item
  const ext = getExt(file.name)
  const rule = RULES[ext]

  if (!rule || hasBlockedSegment(file.name) || !ctx.settings.allowed_extensions.includes(ext)) throw new UploadError('type')
  if (file.size <= 0 || file.size > ctx.settings.max_file_size_bytes) throw new UploadError('size')
  if (file.type && file.type !== 'application/octet-stream' && !rule.mimes.includes(file.type)) throw new UploadError('mime')

  const head = new Uint8Array(await file.slice(0, 64).arrayBuffer())
  if (ext !== 'svg' && !sniff(ext, head)) throw new UploadError('mime')
  throwIfAborted(signal)

  if (ctx.stats) {
    const used = ctx.stats.files_bytes + ctx.stats.trash_bytes
    if (used + file.size > ctx.stats.storage_quota_bytes) throw new UploadError('quota')
  }

  let blob: Blob = file
  if (ext === 'svg') {
    const clean = await sanitizeSvg(file)
    if (!clean) throw new UploadError('unsafe')
    blob = clean
  }

  const checksum = await sha256Hex(blob)
  throwIfAborted(signal)

  const sb = client()
  if (item.skipDuplicates && !item.force) {
    const { data } = await sb.from('media_files').select('id').eq('checksum', checksum).is('deleted_at', null).limit(1)
    if (data && data.length > 0) return 'duplicate'
  }

  let probe: Probe = {}
  if (rule.kind === 'image') probe = await probeImage(blob)
  else if (rule.kind === 'video' || rule.kind === 'audio') probe = await probeMedia(blob, rule.kind)
  throwIfAborted(signal)

  const visibility = rule.canBePublic ? item.visibility : 'private'
  const bucket = visibility === 'public' ? 'media-public' : 'media-private'
  const path = `media/${rule.dir}/${crypto.randomUUID()}.${ext}`

  const { data: sess } = await sb.auth.getSession()
  const token = sess.session?.access_token
  if (!token) throw new UploadError('perm')

  hooks.onStatus('uploading')
  await tusUpload(blob, bucket, path, rule.mimes[0], hooks.onProgress, signal, token)

  hooks.onStatus('saving')
  const { error } = await sb.from('media_files').insert({
    folder_id: item.folderId,
    name: file.name.replace(/[\\/]/g, '_').slice(0, 255),
    original_name: file.name.slice(0, 255),
    storage_bucket: bucket,
    storage_path: path,
    kind: rule.kind,
    mime_type: rule.mimes[0],
    size_bytes: blob.size,
    visibility,
    width: probe.width ?? null,
    height: probe.height ?? null,
    duration_seconds: probe.duration ?? null,
    checksum,
    metadata: item.description.trim() ? { description: item.description.trim() } : {},
  })

  if (error) {
    await sb.storage.from(bucket).remove([path]) // clean up the orphaned object
    if (error.message.includes('STORAGE_QUOTA_EXCEEDED')) throw new UploadError('quota')
    if (error.message.includes('FILE_TOO_LARGE')) throw new UploadError('size')
    if (error.code === '42501') throw new UploadError('perm')
    throw new UploadError('generic', error.message)
  }
  return 'done'
}
