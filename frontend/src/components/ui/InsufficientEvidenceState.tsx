import { AlertTriangle } from 'lucide-react'
import { Card } from './Card'

interface InsufficientEvidenceStateProps {
  title?: string
  description: string
  missingSources?: string[]
  compact?: boolean
}

export function InsufficientEvidenceState({
  title = 'Insufficient evidence',
  description,
  missingSources,
  compact = false,
}: InsufficientEvidenceStateProps) {
  const body = (
    <div
      role="status"
      className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/70 p-4 text-left"
    >
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <p className="text-xs leading-relaxed text-muted">{description}</p>
        {missingSources && missingSources.length > 0 && (
          <p className="text-xs text-warning">
            Missing or partial inputs: {missingSources.join(', ')}
          </p>
        )}
      </div>
    </div>
  )

  return compact ? body : <Card className="p-0 overflow-hidden">{body}</Card>
}
