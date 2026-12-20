import type { ReactNode } from 'react'
import { logoUrl, type Brand } from '../../services/brand'

/** Page frame for public (no login) pages: branded header + centred content. In embed mode: no chrome at all. */
export default function PublicShell({ brand, embed, children }: { brand: Brand; embed?: boolean; children: ReactNode }) {
  if (embed) return <div className="min-h-screen bg-black grid place-items-center">{children}</div>
  const logo = logoUrl(brand)
  return (
    <div className="min-h-screen flex flex-col" style={{ ['--acc' as string]: brand.accent_color }}>
      <header className="h-16 border-b border-line bg-navy-900/80 flex items-center px-4 md:px-8" dir="ltr">
        {logo
          ? <img src={logo} alt={brand.player_name} className="h-9 max-w-[200px] object-contain" />
          : <span className="font-brand font-extrabold tracking-wide text-[15px]">{brand.player_name}</span>}
      </header>
      <main className="flex-1 w-full max-w-4xl mx-auto p-4 md:p-8 space-y-4">{children}</main>
      <footer className="py-6 text-center text-xs text-muted" dir="ltr">{brand.player_name}</footer>
    </div>
  )
}
