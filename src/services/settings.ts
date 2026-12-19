import { client } from './supabase'
import { RULES } from '../utils/files'
import type { Visibility } from '../types'

export interface Settings {
  platform_name: string
  max_file_size_bytes: number
  allowed_extensions: string[]
  default_visibility: Visibility
  storage_quota_bytes: number
  quota_warn_percent: number
}

export async function loadSettings(): Promise<Settings> {
  const { data, error } = await client().from('system_settings').select('key,value')
  if (error) throw error
  const m: Record<string, unknown> = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]))
  const num = (v: unknown, d: number) => (Number.isFinite(Number(v)) && v !== null && v !== undefined ? Number(v) : d)
  const exts = Array.isArray(m.allowed_extensions)
    ? (m.allowed_extensions as unknown[]).map(String).filter((e) => e in RULES)
    : Object.keys(RULES)
  return {
    platform_name: typeof m.platform_name === 'string' ? m.platform_name : 'YALLA RIYADA MEDIA',
    max_file_size_bytes: num(m.max_file_size_bytes, 52428800),
    allowed_extensions: exts,
    default_visibility: m.default_visibility === 'public' ? 'public' : 'private',
    storage_quota_bytes: num(m.storage_quota_bytes, 1073741824),
    quota_warn_percent: num(m.quota_warn_percent, 80),
  }
}
