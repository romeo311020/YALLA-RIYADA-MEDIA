import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { useI18n } from '../contexts/I18nContext'
import { copyText } from '../utils/clipboard'

export default function CopyButton({ text, label, className = 'btn-ghost' }: { text: string | (() => string); label: string; className?: string }) {
  const { t } = useI18n()
  const [ok, setOk] = useState(false)
  return (
    <button type="button" className={className} title={label} aria-label={label}
      onClick={async () => { if (await copyText(typeof text === 'function' ? text() : text)) { setOk(true); window.setTimeout(() => setOk(false), 1500) } }}>
      {ok ? <Check className="w-4 h-4 text-lime" /> : <Copy className="w-4 h-4" />}
      <span className="hidden sm:inline">{ok ? t('copied') : label}</span>
    </button>
  )
}
