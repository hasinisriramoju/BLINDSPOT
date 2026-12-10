import { Clock } from 'lucide-react'
import { cn } from '@/lib/utils'

interface DataFreshnessIndicatorProps {
  windowLabel: string
  partialNote?: string
  className?: string
}

export function DataFreshnessIndicator({
  windowLabel,
  partialNote,
  className,
}: DataFreshnessIndicatorProps) {
  return (
    <div
      className={cn(
        'inline-flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-muted',
        className
      )}
    >
      <Clock className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
      <span>
        Window: <strong className="font-medium text-foreground">{windowLabel}</strong>
      </span>
      {partialNote && (
        <span className="border-l border-border pl-2 text-warning">
          {partialNote}
        </span>
      )}
    </div>
  )
}
