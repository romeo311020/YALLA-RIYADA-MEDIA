import { client } from './supabase'
import { publicPath } from '../utils/urls'

export type LogoPosition = 'tl' | 'tr' | 'bl' | 'br'

export interface Brand {
  player_name: string
  logo_path: string | null
  logo_position: LogoPosition
  logo_opacity: number
  logo_size: number
  accent_color: string
  logo_x: number | null // free position: % of the picture width (centre of the logo); null = use the corner
  logo_y: number | null
  bar_text: string | null // text on the strip under the player; null = default phrase, '' = hidden
}

export const DEFAULT_BRAND: Brand = {
  player_name: 'YALLA RIYADA MEDIA', logo_path: null, logo_position: 'tr', logo_opacity: 0.85, logo_size: 12, accent_color: '#B8FF3B',
  logo_x: null, logo_y: null, bar_text: null,
}

const LEGACY = 'player_name,logo_path,logo_position,logo_opacity,logo_size,accent_color'

export async function loadBrand(): Promise<Brand> {
  // the newest columns need the latest migration; without it we fall back to the basic fields
  let q = await client().from('brand_settings').select(`${LEGACY},logo_x,logo_y,bar_text`).eq('id', 1).maybeSingle()
  if (q.error) q = await client().from('brand_settings').select(LEGACY).eq('id', 1).maybeSingle()
  const data = q.data as (Partial<Brand> & { logo_opacity?: number | string; logo_x?: number | string | null; logo_y?: number | string | null }) | null
  if (!data) return DEFAULT_BRAND
  return {
    ...DEFAULT_BRAND, ...data,
    logo_opacity: Number(data.logo_opacity ?? DEFAULT_BRAND.logo_opacity),
    logo_x: data.logo_x === null || data.logo_x === undefined ? null : Number(data.logo_x),
    logo_y: data.logo_y === null || data.logo_y === undefined ? null : Number(data.logo_y),
    bar_text: data.bar_text ?? null,
  } as Brand
}

/** 'legacy' = saved, but the newest migration is missing so the free position / strip text were not stored. */
export async function saveBrand(b: Brand): Promise<'ok' | 'legacy' | 'error'> {
  const now = new Date().toISOString()
  const full = await client().from('brand_settings').update({ ...b, updated_at: now }).eq('id', 1)
  if (!full.error) return 'ok'
  const { logo_x, logo_y, bar_text, ...rest } = b
  void logo_x; void logo_y; void bar_text
  const old = await client().from('brand_settings').update({ ...rest, updated_at: now }).eq('id', 1)
  return old.error ? 'error' : 'legacy'
}

export function logoUrl(b: Brand): string | null {
  if (!b.logo_path) return null
  return publicPath(b.logo_path)
}
