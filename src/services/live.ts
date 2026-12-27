import { client } from './supabase'
import type { PlayerAd } from './ads'

export type LiveStatus = 'scheduled' | 'live' | 'ended'
export type SourceType = 'hls' | 'file' | 'youtube' | 'iframe'

export interface LiveServer {
  label: string
  source_type: SourceType
  source_url: string
}

export interface LiveStream {
  id: string
  slug: string
  title: string
  description: string | null
  poster_url?: string | null
  source_type: SourceType
  source_url: string
  status: LiveStatus
  scheduled_at: string | null
  show_logo: boolean
  is_active: boolean
  created_at: string
  ad_id: string | null
  ad_off: boolean
  servers?: LiveServer[]
  block_popups?: boolean
}

const COLS = 'id,slug,title,description,poster_url,source_type,source_url,status,scheduled_at,show_logo,is_active,created_at,ad_id,ad_off'

export async function listStreams(): Promise<LiveStream[]> {
  // newer columns need the latest migrations; fall back so the page always loads
  let last: unknown = null
  for (const cols of [`${COLS},servers,block_popups`, `${COLS},servers`, COLS, 'id,slug,title,description,source_type,source_url,status,scheduled_at,show_logo,is_active,created_at,ad_id,ad_off']) {
    const q = await client().from('live_streams').select(cols).order('created_at', { ascending: false })
    if (!q.error) return (q.data ?? []) as unknown as LiveStream[]
    last = q.error
  }
  throw last
}

export type StreamInput = Pick<LiveStream, 'title' | 'description' | 'poster_url' | 'source_type' | 'source_url' | 'scheduled_at' | 'show_logo' | 'ad_id' | 'ad_off'> & { servers?: LiveServer[]; block_popups?: boolean }

export async function createStream(i: StreamInput): Promise<string | null> {
  const { error } = await client().from('live_streams').insert(i)
  return error ? (error.code === '23514' ? 'url' : 'generic') : null
}

export async function updateStream(id: string, patch: Partial<LiveStream>): Promise<string | null> {
  const { error } = await client().from('live_streams').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)
  return error ? (error.code === '23514' ? 'url' : 'generic') : null
}

export async function deleteStream(id: string): Promise<boolean> {
  const { error } = await client().from('live_streams').delete().eq('id', id)
  return !error
}

export interface PublicLive {
  status: 'ok' | 'not_found' | 'error'
  reason?: string
  title?: string
  description?: string | null
  poster_url?: string | null
  live_status?: LiveStatus
  scheduled_at?: string | null
  show_logo?: boolean
  source_type?: SourceType
  source_url?: string | null
  servers?: LiveServer[]
  block_popups?: boolean
  ad?: PlayerAd | null
}

async function getLiveRpc(slug: string): Promise<PublicLive | null> {
  try {
    const { data, error } = await client().rpc('yr_get_live', { p_slug: slug })
    if (error || !data) return null
    return data as PublicLive
  } catch { return null }
}

export async function getLive(slug: string): Promise<PublicLive> {
  let reason = 'network'
  try {
    const r = await fetch('/api/live-resolve', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug }),
    })
    try {
      const j = (await r.json()) as PublicLive & { status: string }
      if (j.status === 'ok') return j
      if (j.status === 'not_found') return { status: 'not_found', reason: j.reason }
      reason = j.reason ?? `http_${r.status}`
    } catch { reason = `http_${r.status}` }
  } catch { /* network / api missing */ }
  // fallback: the direct database function (works without the server key; no ads)
  const f = await getLiveRpc(slug)
  if (f) return f
  return { status: 'error', reason }
}

/** Guess the best source type from a pasted URL. */
export function guessSourceType(url: string): SourceType {
  if (youtubeId(url)) return 'youtube'
  try {
    const p = new URL(url).pathname.toLowerCase()
    if (p.endsWith('.m3u8')) return 'hls'
    if (/\.(mp4|webm|mov|m4v)$/.test(p)) return 'file'
  } catch { /* not a URL yet */ }
  return 'iframe'
}

export function youtubeId(url: string): string | null {
  try {
    const u = new URL(url)
    if (u.hostname === 'youtu.be') return u.pathname.slice(1).split('/')[0] || null
    if (!/(^|\.)youtube(-nocookie)?\.com$/.test(u.hostname)) return null
    const v = u.searchParams.get('v')
    if (v) return v
    const m = u.pathname.match(/^\/(?:live|embed|shorts)\/([\w-]{6,})/)
    return m ? m[1] : null
  } catch { return null }
}

/** Vimeo page or player URL -> video id (so it can be framed by our player shell). */
export function vimeoId(url: string): string | null {
  try {
    const u = new URL(url)
    if (!/(^|\.)vimeo\.com$/i.test(u.hostname)) return null
    const m = u.pathname.match(/\/(?:video\/)?(\d{6,})/)
    return m ? m[1] : null
  } catch { return null }
}
