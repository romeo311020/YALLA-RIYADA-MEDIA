import { client } from './supabase'

export interface ShieldLink {
  id: string
  slug: string
  title: string
  source_url: string
  is_active: boolean
  created_at: string
}

export async function listShieldLinks(): Promise<ShieldLink[]> {
  const { data, error } = await client().from('player_shields')
    .select('id,slug,title,source_url,is_active,created_at')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as ShieldLink[]
}

export async function getShieldLink(slug: string): Promise<ShieldLink | null> {
  const { data, error } = await client().from('player_shields')
    .select('id,slug,title,source_url,is_active,created_at')
    .eq('slug', slug).eq('is_active', true).maybeSingle()
  if (error) throw error
  return data as ShieldLink | null
}

export async function createShieldLink(input: Pick<ShieldLink, 'title' | 'source_url'>): Promise<string | null> {
  const slug = crypto.randomUUID().replace(/-/g, '').slice(0, 12)
  const { error } = await client().from('player_shields').insert({ ...input, slug })
  return error ? 'generic' : null
}

export async function updateShieldLink(id: string, patch: Partial<Pick<ShieldLink, 'title' | 'source_url' | 'is_active'>>): Promise<string | null> {
  const { error } = await client().from('player_shields').update(patch).eq('id', id)
  return error ? 'generic' : null
}

export async function deleteShieldLink(id: string): Promise<boolean> {
  const { error } = await client().from('player_shields').delete().eq('id', id)
  return !error
}

export const shieldUrl = (slug: string) => `${window.location.origin}/shield/${slug}`
export const shieldEmbedUrl = (slug: string) => `${window.location.origin}/embed/shield/${slug}`
export const shieldEmbedCode = (slug: string) => `<iframe src="${shieldEmbedUrl(slug)}" title="Yalla Riyada Player" loading="lazy" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" style="width:100%;aspect-ratio:16/9;border:0;display:block;background:#000"></iframe>`
