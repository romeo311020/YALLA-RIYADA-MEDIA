import { client } from './supabase'

export type AdKind = 'video' | 'image'
export type AdScope = 'video' | 'live' | 'both'

export interface Ad {
  id: string
  label: string
  kind: AdKind
  file_id: string | null
  external_url: string | null
  click_url: string | null
  skip_after: number | null // null = cannot be skipped
  image_seconds: number
  scope: AdScope
  is_default: boolean
  is_active: boolean
  created_at: string
  media_files: { name: string } | null
}

export type AdInput = Omit<Ad, 'id' | 'created_at' | 'media_files'>

/** What the public player receives. */
export interface PlayerAd {
  id: string
  kind: AdKind
  url: string
  click_url: string | null
  skip_after: number | null
  image_seconds: number
}

const COLS = 'id,label,kind,file_id,external_url,click_url,skip_after,image_seconds,scope,is_default,is_active,created_at,media_files(name)'

export async function listAds(): Promise<Ad[]> {
  const { data, error } = await client().from('ads').select(COLS).order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as Ad[]
}

export async function saveAd(input: AdInput, id?: string): Promise<string | null> {
  const { error } = id
    ? await client().from('ads').update(input).eq('id', id)
    : await client().from('ads').insert(input)
  return error ? (error.code === '42501' ? 'perm' : 'generic') : null
}

export async function setAdActive(id: string, is_active: boolean): Promise<boolean> {
  const { error } = await client().from('ads').update({ is_active }).eq('id', id)
  return !error
}

export async function deleteAd(id: string): Promise<boolean> {
  const { error } = await client().from('ads').delete().eq('id', id)
  return !error
}
