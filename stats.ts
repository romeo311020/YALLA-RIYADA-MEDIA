import { client } from './supabase'

export interface Stats {
  files_count: number
  files_bytes: number
  trash_count: number
  trash_bytes: number
  by_kind: Record<string, { count: number; bytes: number }>
  storage_objects_bytes: number
  db_bytes: number
  storage_quota_bytes: number
  db_quota_bytes: number
  warn_percent: number
}

export async function loadStats(): Promise<Stats> {
  const { data, error } = await client().rpc('get_storage_stats')
  if (error) throw error
  return data as Stats
}

export interface RecentFile {
  id: string
  name: string
  kind: string
  size_bytes: number
  created_at: string
  uploader: { full_name: string | null; email: string } | null
}

export async function loadRecentFiles(limit = 6): Promise<RecentFile[]> {
  const { data, error } = await client()
    .from('media_files')
    .select('id,name,kind,size_bytes,created_at,uploader:profiles!uploaded_by(full_name,email)')
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data ?? []) as unknown as RecentFile[]
}

export interface ActivityRow {
  id: string
  action: string
  metadata: Record<string, unknown>
  created_at: string
  actor: { full_name: string | null; email: string } | null
}

export async function loadRecentActivity(limit = 8): Promise<ActivityRow[]> {
  const { data, error } = await client()
    .from('activity_logs')
    .select('id,action,metadata,created_at,actor:profiles!user_id(full_name,email)')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data ?? []) as unknown as ActivityRow[]
}
