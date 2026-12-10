import { useState } from 'react'
import { ChevronDown, ChevronUp, Info } from 'lucide-react'

interface MetricExplanationProps {
  title: string
  formula?: string
  explanation: string
  limitation?: string
}

export function MetricExplanation({
  title,
  formula,
  explanation,
  limitation,
}: MetricExplanationProps) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="rounded-lg border border-border bg-background/60 px-3 py-2 text-xs">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 text-left font-medium text-foreground"
      >
        <span className="inline-flex items-center gap-1.5">
          <Info className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          {title}
        </span>
        {expanded ? (
          <ChevronUp className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <div className="mt-2 space-y-1.5 border-t border-border pt-2 text-muted">
          <p>{explanation}</p>
          {formula && (
            <p className="font-mono text-[11px] text-foreground">
              Formula: {formula}
            </p>
          )}
          {limitation && (
            <p className="text-warning">Limitation: {limitation}</p>
          )}
        </div>
      )}
    </div>
  )
}
