export default function Brand({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`} dir="ltr">
      <span className="grid place-items-center w-9 h-9 rounded-lg bg-lime text-ink font-brand font-extrabold text-lg">Y</span>
      <span className="font-brand font-extrabold tracking-wide text-[15px] leading-none">
        YALLA RIYADA <span className="text-lime">MEDIA</span>
      </span>
    </div>
  )
}
