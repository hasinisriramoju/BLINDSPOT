import { AlertCircle, RefreshCw } from 'lucide-react'
import { Card } from './Card'
import { Button } from './Button'

interface ErrorStateProps {
  title?: string
  message: string
  onRetry?: () => void
  compact?: boolean
}

export function ErrorState({
  title = 'Unable to load data',
  message,
  onRetry,
  compact = false,
}: ErrorStateProps) {
  const content = (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-2.5 py-6 text-center"
    >
      <AlertCircle className="h-7 w-7 text-danger" aria-hidden="true" />
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="max-w-md text-xs text-muted">{message}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} className="mt-1">
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </Button>
      )}
    </div>
  )

  return compact ? content : <Card>{content}</Card>
}
