import DOMPurify from 'dompurify'
import type { MediaKind } from '../types'

export interface FileRule {
  kind: MediaKind
  dir: string          // folder under media/
  mimes: string[]      // accepted browser MIME types; mimes[0] is the canonical one we store
  canBePublic: boolean // the public bucket only accepts these types
}

const img = (mime: string): FileRule => ({ kind: 'image', dir: 'images', mimes: [mime], canBePublic: true })
const vid = (mime: string): FileRule => ({ kind: 'video', dir: 'videos', mimes: [mime], canBePublic: true })
const aud = (...mimes: string[]): FileRule => ({ kind: 'audio', dir: 'audio', mimes, canBePublic: true })
const doc = (mime: string, pub: boolean): FileRule => ({ kind: 'document', dir: 'documents', mimes: [mime], canBePublic: pub })

export const RULES: Record<string, FileRule> = {
  jpg: img('image/jpeg'), jpeg: img('image/jpeg'), png: img('image/png'), webp: img('image/webp'),
  gif: img('image/gif'), svg: img('image/svg+xml'), avif: img('image/avif'),
  mp4: vid('video/mp4'), webm: vid('video/webm'), mov: vid('video/quicktime'),
  mp3: aud('audio/mpeg', 'audio/mp3'),
  wav: aud('audio/wav', 'audio/x-wav', 'audio/wave'),
  ogg: aud('audio/ogg', 'application/ogg'),
  m4a: aud('audio/mp4', 'audio/x-m4a', 'audio/m4a'),
  pdf: doc('application/pdf', true),
  txt: doc('text/plain', true),
  docx: doc('application/vnd.openxmlformats-officedocument.wordprocessingml.document', false),
  xlsx: doc('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', false),
  pptx: doc('application/vnd.openxmlformats-officedocument.presentationml.presentation', false),
  zip: { kind: 'archive', dir: 'archives', mimes: ['application/zip', 'application/x-zip-compressed'], canBePublic: false },
}

const BLOCKED = new Set([
  'exe', 'msi', 'bat', 'cmd', 'com', 'scr', 'pif', 'js', 'mjs', 'cjs', 'vbs', 'vbe', 'wsf', 'ps1', 'sh', 'bash',
  'jar', 'apk', 'dll', 'sys', 'php', 'phtml', 'py', 'rb', 'pl', 'html', 'htm', 'xhtml', 'hta', 'lnk', 'reg',
  'app', 'dmg', 'iso', 'deb', 'rpm', 'swf',
])

export function getExt(name: string): string {
  const i = name.lastIndexOf('.')
  return i < 0 ? '' : name.slice(i + 1).toLowerCase()
}

/** true if any extension segment (e.g. "photo.php.jpg") is an executable/script type */
export function hasBlockedSegment(name: string): boolean {
  return name.split('.').slice(1).some((s) => BLOCKED.has(s.toLowerCase()))
}

export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)))
  const v = n / 1024 ** i
  return `${v >= 100 || i === 0 ? v.toFixed(0) : v.toFixed(1)} ${units[i]}`
}

const ascii = (b: Uint8Array, off: number, len: number) =>
  String.fromCharCode(...Array.from(b.slice(off, off + len)))

/** Verifies the real file signature (magic bytes) matches the extension. SVG is handled separately. */
export function sniff(ext: string, h: Uint8Array): boolean {
  switch (ext) {
    case 'jpg': case 'jpeg': return h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff
    case 'png': return h[0] === 0x89 && ascii(h, 1, 3) === 'PNG'
    case 'gif': return ascii(h, 0, 4) === 'GIF8'
    case 'webp': return ascii(h, 0, 4) === 'RIFF' && ascii(h, 8, 4) === 'WEBP'
    case 'avif': return ascii(h, 4, 4) === 'ftyp' && /avif|avis|mif1/.test(ascii(h, 8, 4))
    case 'mp4': case 'm4a': return ascii(h, 4, 4) === 'ftyp'
    case 'mov': return ascii(h, 4, 4) === 'ftyp' || ['moov', 'mdat', 'free', 'wide', 'skip'].includes(ascii(h, 4, 4))
    case 'webm': return h[0] === 0x1a && h[1] === 0x45 && h[2] === 0xdf && h[3] === 0xa3
    case 'mp3': return ascii(h, 0, 3) === 'ID3' || (h[0] === 0xff && (h[1] & 0xe0) === 0xe0)
    case 'wav': return ascii(h, 0, 4) === 'RIFF' && ascii(h, 8, 4) === 'WAVE'
    case 'ogg': return ascii(h, 0, 4) === 'OggS'
    case 'pdf': return ascii(h, 0, 5) === '%PDF-'
    case 'zip': case 'docx': case 'xlsx': case 'pptx': return h[0] === 0x50 && h[1] === 0x4b
    case 'txt': return !Array.from(h).includes(0)
    default: return false
  }
}

export async function sha256Hex(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Removes scripts / event handlers / foreignObject from SVG. Returns null if nothing valid remains. */
export async function sanitizeSvg(file: Blob): Promise<Blob | null> {
  const text = await file.text()
  if (!/<svg[\s>]/i.test(text)) return null
  const clean = String(
    DOMPurify.sanitize(text, { USE_PROFILES: { svg: true, svgFilters: true }, FORBID_TAGS: ['foreignObject'] }),
  )
  if (!/<svg[\s>]/i.test(clean)) return null
  return new Blob([clean], { type: 'image/svg+xml' })
}

export interface Probe { width?: number; height?: number; duration?: number }

export function probeImage(blob: Blob): Promise<Probe> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob)
    const el = new Image()
    const done = (p: Probe) => { URL.revokeObjectURL(url); resolve(p) }
    const timer = window.setTimeout(() => done({}), 8000)
    el.onload = () => { window.clearTimeout(timer); done({ width: el.naturalWidth || undefined, height: el.naturalHeight || undefined }) }
    el.onerror = () => { window.clearTimeout(timer); done({}) }
    el.src = url
  })
}

export function probeMedia(blob: Blob, kind: 'video' | 'audio'): Promise<Probe> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob)
    const el = document.createElement(kind)
    el.preload = 'metadata'
    const done = (p: Probe) => { URL.revokeObjectURL(url); el.removeAttribute('src'); resolve(p) }
    const timer = window.setTimeout(() => done({}), 8000)
    el.onloadedmetadata = () => {
      window.clearTimeout(timer)
      const p: Probe = {}
      if (Number.isFinite(el.duration)) p.duration = Math.round(el.duration * 100) / 100
      if (el instanceof HTMLVideoElement && el.videoWidth) { p.width = el.videoWidth; p.height = el.videoHeight }
      done(p)
    }
    el.onerror = () => { window.clearTimeout(timer); done({}) }
    el.src = url
  })
}
