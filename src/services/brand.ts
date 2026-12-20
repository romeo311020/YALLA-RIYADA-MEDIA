import { client } from './supabase'

export type LogoPosition = 'tl' | 'tr' | 'bl' | 'br'

export interface Brand {
  player_name: string
  logo_path: string | null
  logo_position: LogoPosition
  logo_opacity: number
  logo_size: number
  accent_color: string
}

export const DEFAULT_BRAND: Brand = {
  player_name: 'YALLA RIYADA MEDIA', logo_path: null, logo_position: 'tr', logo_opacity: 0.85, logo_size: 12, accent_color: '#B8FF3B',
}

export async function loadBrand(): Promise<Brand> {
  const { data } = await client()
    .from('brand_settings')
    .select('player_name,logo_path,logo_position,logo_opacity,logo_size,accent_color')
    .eq('id', 1)
    .maybeSingle()
  if (!data) return DEFAULT_BRAND
  return { ...DEFAULT_BRAND, ...data, logo_opacity: Number(data.logo_opacity) } as Brand
}

export async function saveBrand(b: Brand): Promise<boolean> {
  const { error } = await client()
    .from('brand_settings')
    .update({ ...b, updated_at: new Date().toISOString() })
    .eq('id', 1)
  return !error
}

export function logoUrl(b: Brand): string | null {
  if (!b.logo_path) return null
  return client().storage.from('media-public').getPublicUrl(b.logo_path).data.publicUrl
}
