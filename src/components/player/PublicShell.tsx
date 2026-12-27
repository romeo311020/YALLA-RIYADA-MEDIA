import type { ReactNode } from 'react'
import type { Brand } from '../../services/brand'

/** Public (no login) page frame: just the stage. Edge-to-edge on phones. No name, header or footer. */
export default function PublicShell({ brand, embed, children }: { brand: Brand; embed?: boolean; children: ReactNode }) {
  if (embed) return <div className="min-h-[100dvh] bg-black grid place-items-center">{children}</div>
  return (
    <div
      className="min-h-[100dvh] pitch-bg flex items-start sm:items-center justify-center sm:p-6 lg:p-10"
      style={{ ['--acc' as string]: brand.accent_color, paddingTop: 'env(safe-area-inset-top)' }}
    >
      <main className="w-full max-w-5xl">{children}</main>
    </div>
  )
}
