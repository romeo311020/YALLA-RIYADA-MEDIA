import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useI18n } from '../contexts/I18nContext'

export default function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const { t } = useI18n()
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', k)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = prev }
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center p-0 sm:p-4 bg-black/70" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`card w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[92dvh] overflow-auto !rounded-b-none sm:!rounded-b-lg pb-[env(safe-area-inset-bottom)]`}>
        <div className="flex items-center justify-between px-5 h-14 border-b border-line">
          <h2 className="font-semibold">{title}</h2>
          <button type="button" className="btn-ghost !h-8 !px-2" onClick={onClose} aria-label={t('close')}><X className="w-4 h-4" /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}
