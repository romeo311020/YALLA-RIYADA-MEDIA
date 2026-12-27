import { client } from './supabase'
import type { PlayerAd } from './ads'

export interface ShareLink {
  id: string
  slug: string
  file_id: string
  title: string | null
  has_password: boolean
  expires_at: string | null
  max_views: number | null
  view_count: number
  allow_download: boolean
  show_logo: boolean
  is_active: boolean
  created_by: string | null
  created_at: string
  last_viewed_at: string | null
  ad_id: string | null
  ad_off: boolean
  media_files: { name: string; kind: string } | null
}

const COLS =
  'id,slug,file_id,title,has_password,expires_at,max_views,view_count,allow_download,show_logo,is_active,created_by,created_at,last_viewed_at,ad_id,ad_off,media_files(name,kind)'

export async function listShares(): Promise<ShareLink[]> {
  const { data, error } = await client().from('share_links').select(COLS).order('created_at', { ascending: false }).limit(500)
  if (error) throw error
  return (data ?? []) as unknown as ShareLink[]
}

export type ShareStatus = 'active' | 'disabled' | 'expired' | 'limit'
export function shareStatus(l: ShareLink): ShareStatus {
  if (!l.is_active) return 'disabled'
  if (l.expires_at && new Date(l.expires_at).getTime() <= Date.now()) return 'expired'
  if (l.max_views !== null && l.view_count >= l.max_views) return 'limit'
  return 'active'
}

export interface ShareInput {
  title: string
  password: string
  expires_at: string | null
  max_views: number | null
  allow_download: boolean
  show_logo: boolean
}

export function errCode(message: string | undefined): string {
  if (!message) return 'generic'
  if (message.includes('PASSWORD_TOO_SHORT')) return 'shortPw'
  if (message.includes('FORBIDDEN')) return 'perm'
  return 'generic'
}

export async function createShare(fileId: string, i: ShareInput): Promise<{ slug?: string; id?: string; error?: string }> {
  const { data, error } = await client().rpc('yr_create_share_link', {
    p_file_id: fileId, p_title: i.title || null, p_password: i.password || null, p_expires_at: i.expires_at,
    p_max_views: i.max_views, p_allow_download: i.allow_download, p_show_logo: i.show_logo,
  })
  if (error) return { error: errCode(error.message) }
  const d = data as { slug: string; id: string }
  return { slug: d.slug, id: d.id }
}

export async function updateShare(
  id: string, patch: Record<string, unknown>, opts: { password?: string; clearPassword?: boolean } = {},
): Promise<string | null> {
  const { error } = await client().rpc('yr_update_share_link', {
    p_id: id, p_patch: patch, p_password: opts.password || null, p_clear_password: opts.clearPassword ?? false,
  })
  return error ? errCode(error.message) : null
}

export async function deleteShare(id: string): Promise<boolean> {
  const { error } = await client().rpc('yr_delete_share_link', { p_id: id })
  return !error
}

export const shareUrl = (slug: string) => `${window.location.origin}/s/${slug}`
export const liveUrl = (slug: string) => `${window.location.origin}/live/${slug}`
/** Direct responsive player URL for embedding in apps that accept a URL (no iframe markup). */
export const liveEmbedUrl = (slug: string) => `${window.location.origin}/embed/live/${slug}`
export const embedCode = (path: string) => `${window.location.origin}/embed${path}`

// ---- public resolve (anonymous, through the Edge Function) ----
export type ResolveStatus = 'not_found' | 'disabled' | 'expired' | 'limit' | 'password_required' | 'wrong_password' | 'locked' | 'error'
export type Resolved =
  | { status: 'ok'; title: string | null; file_name: string; kind: string; mime: string; duration: number | null; show_logo: boolean; url: string; download_url: string | null; ad: PlayerAd | null }
  | { status: ResolveStatus; reason?: string }

const inflight = new Map<string, Promise<Resolved>>()

/** De-duplicated so React StrictMode's double effect never counts a view twice. */
export function resolveShare(slug: string, password: string): Promise<Resolved> {
  const key = `${slug}\u0000${password}`
  const hit = inflight.get(key)
  if (hit) return hit
  const p: Promise<Resolved> = fetch('/api/share-resolve', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug, password }),
  })
    .then(async (r): Promise<Resolved> => {
      try { return (await r.json()) as Resolved } catch { return { status: 'error', reason: `http_${r.status}` } }
    })
    .catch((): Resolved => ({ status: 'error', reason: 'network' }))
  inflight.set(key, p)
  window.setTimeout(() => inflight.delete(key), 3000)
  return p
}

/** An existing permanent link (no password / expiry / view limit) for this file, if any. */
export async function findOpenLink(fileId: string): Promise<string | null> {
  const { data } = await client().from('share_links').select('slug')
    .eq('file_id', fileId).eq('is_active', true).eq('has_password', false)
    .is('expires_at', null).is('max_views', null).order('created_at', { ascending: true }).limit(1)
  return data && data.length ? (data[0].slug as string) : null
}

export async function setShareAd(id: string, adId: string | null, adOff: boolean): Promise<boolean> {
  const { error } = await client().rpc('yr_set_share_ad', { p_id: id, p_ad_id: adId, p_ad_off: adOff })
  return !error
}
