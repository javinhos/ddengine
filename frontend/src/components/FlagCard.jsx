import { useState } from 'react'

const SEV = {
  ALTA:  { label: 'Alta',  dot: 'bg-red-500',   badge: 'bg-red-500/10 text-red-400 border-red-500/20',   bar: 'bg-red-500' },
  MEDIA: { label: 'Media', dot: 'bg-amber-500', badge: 'bg-amber-500/10 text-amber-400 border-amber-500/20', bar: 'bg-amber-500' },
  BAJA:  { label: 'Baja',  dot: 'bg-green-500', badge: 'bg-green-500/10 text-green-400 border-green-500/20', bar: 'bg-green-500' },
}

export default function FlagCard({ flag, index, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  const sev = SEV[flag.severity] || SEV.MEDIA

  return (
    <div
      className="fade-up rounded-xl border border-border bg-card overflow-hidden hover:border-border2 transition-colors"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-3 px-5 py-4 text-left group"
      >
        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${sev.dot}`} />
        <span className="flex-1 text-sm font-medium text-text leading-snug">{flag.title}</span>
        <span className={`text-[11px] font-mono px-2 py-0.5 rounded border flex-shrink-0 ${sev.badge}`}>
          {sev.label}
        </span>
        <svg
          className={`w-4 h-4 text-muted transition-transform flex-shrink-0 ${open ? 'rotate-180' : ''}`}
          fill="none" viewBox="0 0 24 24" stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="px-5 pb-5 border-t border-border fade-in">
          <p className="text-sm text-dim leading-relaxed mt-4 mb-4">{flag.finding}</p>

          <div className="bg-surface rounded-lg border border-border p-3 mb-4">
            <p className="text-[11px] font-mono text-muted mb-1 uppercase tracking-wider">Evidencia</p>
            <p className="text-xs font-mono text-accent leading-relaxed">{flag.evidence}</p>
          </div>

          <div className="flex gap-3 items-start">
            <div className="w-1 flex-shrink-0 mt-1 self-stretch rounded-full bg-border2" />
            <div>
              <p className="text-[11px] font-mono text-muted mb-1 uppercase tracking-wider">Pregunta para management call</p>
              <p className="text-sm text-dim italic leading-relaxed">{flag.question}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
