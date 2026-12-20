import { client } from './supabase'

export interface MediaRow {
  id: string
  name: string
  kind: 'image' | 'video' | 'audio' | 'document' | 'archive'
  mime_type: string
  size_bytes: number
  visibility: 'public' | 'private'
  storage_bucket: string
  storage_path: string
  duration_seconds: number | null
  created_at: string
}

const COLS = 'id,name,kind,mime_type,size_bytes,visibility,storage_bucket,storage_path,duration_seconds,created_at'

export async function listMedia(opts: { q?: string; kind?: string; limit?: number } = {}): Promise<MediaRow[]> {
  let q = client().from('media_files').select(COLS).is('deleted_at', null).order('created_at', { ascending: false }).limit(opts.limit ?? 200)
  if (opts.kind) q = q.eq('kind', opts.kind)
  if (opts.q?.trim()) q = q.ilike('name', `%${opts.q.trim().replace(/[%_,()]/g, ' ')}%`)
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as MediaRow[]
}

/** Playback URL for staff previews (public URL, or a short-lived signed URL for private files). */
export async function previewUrl(f: Pick<MediaRow, 'storage_bucket' | 'storage_path'>): Promise<string | null> {
  const s = client().storage.from(f.storage_bucket)
  if (f.storage_bucket === 'media-public') return s.getPublicUrl(f.storage_path).data.publicUrl
  const { data, error } = await s.createSignedUrl(f.storage_path, 3600)
  return error ? null : data.signedUrl
}

const PUBLIC_EXT = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'avif', 'mp4', 'webm', 'mov', 'mp3', 'wav', 'ogg', 'm4a', 'pdf', 'txt']

/** Permanent direct URL. Only exists for files in the public bucket. */
export function publicFileUrl(f: Pick<MediaRow, 'storage_bucket' | 'storage_path'>): string | null {
  if (f.storage_bucket !== 'media-public') return null
  return client().storage.from('media-public').getPublicUrl(f.storage_path).data.publicUrl
}

export function canMakePublic(f: Pick<MediaRow, 'storage_path'>): boolean {
  return PUBLIC_EXT.includes((f.storage_path.split('.').pop() ?? '').toLowerCase())
}

/** Moves a private file to the public bucket (server-side). Returns null on success or an error code. */
export async function makePublic(fileId: string): Promise<string | null> {
  const { data } = await client().auth.getSession()
  const token = data.session?.access_token
  if (!token) return 'no_session'
  try {
    const r = await fetch('/api/make-public', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ fileId }),
    })
    const j = (await r.json().catch(() => ({}))) as { status?: string; reason?: string }
    return j.status === 'ok' ? null : (j.reason ?? `http_${r.status}`)
  } catch { return 'network' }
}
