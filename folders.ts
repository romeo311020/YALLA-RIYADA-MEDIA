import { client } from './supabase'

export interface Folder { id: string; name: string; parent_id: string | null }

export async function listFolders(): Promise<Folder[]> {
  const { data, error } = await client().from('media_folders').select('id,name,parent_id').order('name')
  if (error) throw error
  return (data ?? []) as Folder[]
}

export async function createFolder(name: string, parentId: string | null = null): Promise<{ id?: string; error?: string }> {
  const { data, error } = await client()
    .from('media_folders')
    .insert({ name, parent_id: parentId })
    .select('id')
    .single()
  if (error) return { error: error.code === '23505' ? 'exists' : error.code === '42501' ? 'perm' : 'generic' }
  return { id: data.id as string }
}
