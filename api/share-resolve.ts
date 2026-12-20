// Vercel serverless function: validates a share link (+ optional password) and returns a playable URL (+ optional ad).
// Needs the server-side env var SUPABASE_SERVICE_ROLE_KEY (never prefixed with VITE_).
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
  const password = String(body?.password ?? '').slice(0, 200)
  if (!/^[A-Za-z0-9]{6,40}$/.test(slug)) return res.status(200).json({ status: 'not_found' })

  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const fwd = String(req.headers['x-forwarded-for'] ?? req.headers['x-real-ip'] ?? 'unknown')
  const ip = fwd.split(',')[0].trim().slice(0, 64)

  const { data, error } = await admin.rpc('yr_resolve_share', { p_slug: slug, p_password: password, p_client: ip })
  if (error || !data) {
    console.error('yr_resolve_share failed:', error?.message)
    return res.status(200).json({ status: 'error', reason: 'rpc_failed' })
  }
  if (data.status !== 'ok') return res.status(200).json({ status: data.status })

  const bucket = String(data.bucket)
  const path = String(data.path)
  let fileUrl: string
  let downloadUrl: string | null = null

  if (bucket === 'media-public') {
    // served from our own domain (vercel.json proxies /media/* to storage)
    fileUrl = `/${path}`
    if (data.allow_download) downloadUrl = `/${path}?download=${encodeURIComponent(String(data.file_name))}`
  } else {
    const a = await admin.storage.from(bucket).createSignedUrl(path, SIGNED_SECONDS)
    if (a.error || !a.data) {
      console.error('createSignedUrl failed:', a.error?.message)
      return res.status(200).json({ status: 'error', reason: 'sign_failed' })
    }
    fileUrl = a.data.signedUrl
    if (data.allow_download) {
      const d = await admin.storage.from(bucket).createSignedUrl(path, SIGNED_SECONDS, { download: data.file_name })
      downloadUrl = d.data?.signedUrl ?? null
    }
  }

  let ad = null
  if (data.kind === 'video') {
    const { data: row } = await admin.from('share_links').select('ad_id,ad_off').eq('slug', slug).maybeSingle()
    ad = await resolveAd(admin, row?.ad_id ?? null, Boolean(row?.ad_off), 'video')
  }

  // the title is only returned when the link has its own custom title (never the raw file name)
  const title = data.title && data.title !== data.file_name ? data.title : null

  return res.status(200).json({
    status: 'ok', title, file_name: data.file_name, kind: data.kind, mime: data.mime, width: data.width, height: data.height,
    duration: data.duration, show_logo: data.show_logo, url: fileUrl, download_url: downloadUrl, ad,
  })
}
