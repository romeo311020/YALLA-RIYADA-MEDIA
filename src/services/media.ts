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
