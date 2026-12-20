// Vercel serverless function: validates a share link (+ optional password) and returns a playable URL.
// Needs ONE server-side env var in Vercel: SUPABASE_SERVICE_ROLE_KEY (never prefixed with VITE_, never sent to the browser).
import { createClient } from '@supabase/supabase-js'

declare const process: { env: Record<string, string | undefined> }

const SIGNED_SECONDS = 2 * 60 * 60 // private files: playback URL lives 2 hours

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
    fileUrl = admin.storage.from(bucket).getPublicUrl(path).data.publicUrl
    if (data.allow_download) {
      downloadUrl = admin.storage.from(bucket).getPublicUrl(path, { download: data.file_name }).data.publicUrl
    }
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

  return res.status(200).json({
    status: 'ok', title: data.title, kind: data.kind, mime: data.mime, width: data.width, height: data.height,
    duration: data.duration, show_logo: data.show_logo, url: fileUrl, download_url: downloadUrl,
  })
}
