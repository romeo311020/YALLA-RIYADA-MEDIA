import type { CSSProperties, ReactNode } from 'react'
import { useI18n } from '../../contexts/I18nContext'
import { logoUrl, type Brand } from '../../services/brand'

/** The strip under every live player: same look for every server (YouTube, other pages, our own player). */
export default function BrandBar({ brand, live = true, showLogo = true, left, right, centerAction, prominent = false }: {
  brand: Brand; live?: boolean; showLogo?: boolean; left?: ReactNode; right?: ReactNode; centerAction?: ReactNode; prominent?: boolean
}) {
  const { t } = useI18n()
  const logo = showLogo ? logoUrl(brand) : null
  const text = brand.bar_text === null || brand.bar_text === undefined ? t('barTextDefault') : brand.bar_text.trim()
  const accent = { ['--acc' as string]: brand.accent_color } as CSSProperties
  return (
    <div dir="ltr" style={accent} className={`relative shrink-0 flex items-center gap-2.5 px-3 sm:px-4 bg-gradient-to-b from-[#0b1120] to-[#070a12] ${prominent ? 'min-h-[112px] py-3.5 flex-col justify-center' : 'h-14'}`}>
      <span className="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${brand.accent_color}aa, transparent)` }} />
      {prominent ? (
        <>
          <div className="absolute top-3 left-3 sm:left-4 flex items-center gap-2">
            {left}
            {live && (
              <span className="h-7 px-3 inline-flex items-center gap-1.5 rounded-md bg-signal text-xs font-extrabold text-white shrink-0">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" /> {t('pl_live2')}
              </span>
            )}
          </div>
          {text && <span dir="auto" className="w-full text-center text-lg sm:text-2xl font-extrabold tracking-wide text-white leading-7">{text}</span>}
          {centerAction && <div className="flex w-full justify-center">{centerAction}</div>}
          {logo && <img src={logo} alt="" draggable={false} className="absolute top-2 right-3 h-8 max-w-[120px] object-contain shrink-0" />}
          {right}
        </>
      ) : (
        <>
          {left}
          {live && (
            <span className="h-6 px-2 inline-flex items-center gap-1.5 rounded bg-signal text-[11px] font-bold text-white shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> {t('pl_live2')}
            </span>
          )}
          {text ? <span dir="auto" className="min-w-0 flex-1 truncate text-sm font-semibold text-white/90">{text}</span> : <span className="flex-1" />}
          {logo && <img src={logo} alt="" draggable={false} className="h-8 max-w-[140px] object-contain shrink-0" />}
          {right}
        </>
      )}
    </div>
  )
}
