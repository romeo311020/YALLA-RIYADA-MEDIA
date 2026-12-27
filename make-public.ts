// Vercel serverless function: moves a file from the private bucket to the public bucket so it gets a permanent direct URL.
// Caller must be a signed-in ADMIN or EDITOR (verified here from the user's access token).
import { createClient } from '@supabase/supabase-js'

declare const process: { env: Record<string, string | undefined> }

const PUBLIC_EXT = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'avif', 'mp4', 'webm', 'mov', 'mp3', 'wav', 'ogg', 'm4a', 'pdf', 'txt'])

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).json({ status: 'error', reason: 'method' })

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return res.status(200).json({ status: 'error', reason: 'server_not_configured' })

  const token = String(req.headers.authorization ?? '').replace(/^Bearer\s+/i, '')
  if (!token) return res.status(401).json({ status: 'error', reason: 'no_token' })

  let body = req.body
  if (typeof body === 'string') { try { body = JSON.parse(body) } catch { body = {} } }
  const fileId = String(body?.fileId ?? '')
  if (!/^[0-9a-f-]{36}$/i.test(fileId)) return res.status(400).json({ status: 'error', reason: 'bad_id' })

  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

  const { data: u, error: ue } = await admin.auth.getUser(token)
  if (ue || !u?.user) return res.status(401).json({ status: 'error', reason: 'bad_token' })

  const { data: p } = await admin.from('profiles').select('role,is_active').eq('id', u.user.id).maybeSingle()
  if (!p || !p.is_active || !['ADMIN', 'EDITOR'].includes(String(p.role))) {
    return res.status(403).json({ status: 'error', reason: 'forbidden' })
  }

  const { data: f } = await admin.from('media_files')
    .select('id,storage_bucket,storage_path,visibility,deleted_at').eq('id', fileId).maybeSingle()
  if (!f || f.deleted_at) return res.status(404).json({ status: 'error', reason: 'not_found' })
  if (f.visibility === 'public') return res.status(200).json({ status: 'ok' })

  const ext = String(f.storage_path).split('.').pop()?.toLowerCase() ?? ''
  if (!PUBLIC_EXT.has(ext)) return res.status(200).json({ status: 'error', reason: 'type_not_public' })

  const priv = admin.storage.from('media-private')
  const cp = await priv.copy(f.storage_path, f.storage_path, { destinationBucket: 'media-public' })
  if (cp.error && !/exist|duplicate/i.test(cp.error.message)) {
    console.error('copy failed:', cp.error.message)
    return res.status(200).json({ status: 'error', reason: 'copy_failed' })
  }

  const up = await admin.from('media_files').update({ storage_bucket: 'media-public', visibility: 'public' }).eq('id', f.id)
  if (up.error) {
    console.error('db update failed:', up.error.message)
    await admin.storage.from('media-public').remove([f.storage_path])
    return res.status(200).json({ status: 'error', reason: 'db_failed' })
  }
  await priv.remove([f.storage_path])
  return res.status(200).json({ status: 'ok' })
}
