// Vercel serverless function: public data for a live stream page (+ optional pre-roll ad).
// The stream URL is only returned while the stream status is "live".
import { createClient } from '@supabase/supabase-js'

declare const process: { env: Record<string, string | undefined> }

const SIGNED_SECONDS = 2 * 60 * 60

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function resolveAd(admin: any, adId: string | null, adOff: boolean, scope: 'video' | 'live') {
  if (adOff) return null
  const cols = 'id,kind,file_id,external_url,click_url,skip_after,image_seconds'
  let ad = null
  if (adId) {
    const { data } = await admin.from('ads').select(cols).eq('id', adId).eq('is_active', true).maybeSingle()
    ad = data
  } else {
    const { data } = await admin.from('ads').select(cols).eq('is_default', true).eq('is_active', true)
      .in('scope', [scope, 'both']).order('created_at', { ascending: true }).limit(1)
    ad = data && data.length ? data[0] : null
  }
  if (!ad) return null
  let url: string | null = null
  if (ad.file_id) {
    const { data: f } = await admin.from('media_files').select('storage_bucket,storage_path,deleted_at').eq('id', ad.file_id).maybeSingle()
    if (!f || f.deleted_at) return null
    if (f.storage_bucket === 'media-public') url = `/${f.storage_path}`
    else {
      const s = await admin.storage.from(f.storage_bucket).createSignedUrl(f.storage_path, SIGNED_SECONDS)
      url = s.data?.signedUrl ?? null
    }
  } else url = ad.external_url
  if (!url) return null
  return { id: ad.id, kind: ad.kind, url, click_url: ad.click_url, skip_after: ad.skip_after, image_seconds: ad.image_seconds }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ status: 'error', reason: 'method' })

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return res.status(200).json({ status: 'error', reason: 'server_not_configured' })

  let body = req.body
  if (typeof body === 'string') { try { body = JSON.parse(body) } catch { body = {} } }
  const slug = String(body?.slug ?? '').slice(0, 40)
  if (!/^[A-Za-z0-9]{6,40}$/.test(slug)) return res.status(200).json({ status: 'not_found' })

  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const BASE = 'title,description,poster_url,status,scheduled_at,show_logo,source_type,source_url'
  const LEGACY_BASE = 'title,description,status,scheduled_at,show_logo,source_type,source_url'
  // newer columns need the latest migrations; fall back tier by tier so streams keep working
  const tiers = [
    { cols: `${BASE},ad_id,ad_off,servers,block_popups`, ads: true, servers: true },
    { cols: `${BASE},ad_id,ad_off,servers`, ads: true, servers: true },
    { cols: `${BASE},ad_id,ad_off`, ads: true, servers: false },
    { cols: BASE, ads: false, servers: false },
    { cols: `${LEGACY_BASE},ad_id,ad_off,servers,block_popups`, ads: true, servers: true },
    { cols: `${LEGACY_BASE},ad_id,ad_off,servers`, ads: true, servers: true },
    { cols: `${LEGACY_BASE},ad_id,ad_off`, ads: true, servers: false },
    { cols: LEGACY_BASE, ads: false, servers: false },
  ]
  let withAds = false
  let withServers = false
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q: any = null
  for (const tier of tiers) {
    q = await admin.from('live_streams').select(tier.cols).eq('slug', slug).eq('is_active', true).maybeSingle()
    if (!q.error) { withAds = tier.ads; withServers = tier.servers; break }
  }
  const s = q?.data
  const qe = q?.error
  if (qe) {
    console.error('live_streams query failed:', qe.code, qe.message)
    return res.status(200).json({ status: 'error', reason: `query_failed_${qe.code ?? 'x'}` })
  }
  if (!s) return res.status(200).json({ status: 'not_found', reason: 'no_match' })

  const isLive = s.status === 'live'
  let ad = null
  if (isLive && withAds) { try { ad = await resolveAd(admin, s.ad_id ?? null, Boolean(s.ad_off), 'live') } catch { ad = null } }

  // extra servers are only exposed while the stream is live, and only well-formed https entries
  const TYPES = ['hls', 'file', 'youtube', 'iframe']
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const servers = isLive && withServers && Array.isArray((s as any).servers)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ? (s as any).servers.slice(0, 7)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .filter((x: any) => x && TYPES.includes(x.source_type) && typeof x.source_url === 'string' && /^https:\/\//i.test(x.source_url) && x.source_url.length <= 1000)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((x: any) => ({ label: typeof x.label === 'string' ? x.label.slice(0, 30) : '', source_type: x.source_type, source_url: x.source_url }))
    : []

  return res.status(200).json({
    status: 'ok', title: s.title, description: s.description, poster_url: s.poster_url ?? null, live_status: s.status, scheduled_at: s.scheduled_at,
    show_logo: s.show_logo, source_type: s.source_type, source_url: isLive ? s.source_url : null, servers, ad,
    block_popups: s.block_popups ?? true,
  })
}
