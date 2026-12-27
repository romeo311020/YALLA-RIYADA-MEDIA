export default function Brand({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`} dir="ltr">
      <span className="grid place-items-center w-9 h-9 rounded-md bg-lime text-ink shadow-[0_0_24px_-4px_rgba(184,255,59,0.7)]">
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] translate-x-px" fill="currentColor" aria-hidden="true">
          <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
        </svg>
      </span>
      <span className="leading-none">
        <span className="block font-brand font-extrabold text-[15px] cursor">YALLA_RIYADA</span>
        <span className="block font-brand font-bold text-[10px] text-lime/80 mt-1">media.sys</span>
      </span>
    </div>
  )
}
