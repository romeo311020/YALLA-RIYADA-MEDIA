import type { ReactNode } from 'react'
import type { Brand } from '../../services/brand'

/** Public (no login) page frame: just the stage. No platform name, no header, no footer. */
export default function PublicShell({ brand, embed, children }: { brand: Brand; embed?: boolean; children: ReactNode }) {
  if (embed) return <div className="min-h-screen bg-black grid place-items-center">{children}</div>
  return (
    <div className="min-h-screen pitch-bg grid place-items-center p-3 sm:p-6 lg:p-10" style={{ ['--acc' as string]: brand.accent_color }}>
      <main className="w-full max-w-5xl">{children}</main>
    </div>
  )
}
