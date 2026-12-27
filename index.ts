export type Role = 'ADMIN' | 'EDITOR' | 'VIEWER'
export type Lang = 'ar' | 'en'
export type MediaKind = 'image' | 'video' | 'audio' | 'document' | 'archive'
export type Visibility = 'public' | 'private'
export type UploadStatus =
  | 'queued' | 'checking' | 'uploading' | 'saving' | 'done' | 'error' | 'cancelled' | 'duplicate'

export interface Profile {
  id: string
  email: string
  full_name: string | null
  role: Role
  is_active: boolean
}

export interface UploadItem {
  id: string
  file: File
  status: UploadStatus
  progress: number
  folderId: string | null
  visibility: Visibility
  description: string
  skipDuplicates: boolean
  force?: boolean
  error?: string
  detail?: string
}
