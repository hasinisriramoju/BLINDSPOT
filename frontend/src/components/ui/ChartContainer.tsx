import type { ReactNode } from 'react'
import { Card } from './Card'
import { LoadingSkeleton } from './LoadingSkeleton'
import { EmptyState } from './EmptyState'
import { ErrorState } from './ErrorState'

interface ChartContainerProps {
  title: string
  subtitle?: string
  headerAction?: ReactNode
  footer?: ReactNode
  isLoading?: boolean
  isEmpty?: boolean
  emptyMessage?: string
  error?: string | null
  onRetry?: () => void
  children: ReactNode
}

export function ChartContainer({
  title,
  subtitle,
  headerAction,
  footer,
  isLoading,
  isEmpty,
  emptyMessage = 'No records available for the selected window.',
  error,
  onRetry,
  children,
}: ChartContainerProps) {
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-foreground">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>
        {headerAction && <div className="shrink-0">{headerAction}</div>}
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} compact />
      ) : isEmpty ? (
        <EmptyState title="No chart data" description={emptyMessage} compact />
      ) : (
        <div className="min-h-[240px] w-full">{children}</div>
      )}

      {footer && <div className="border-t border-border pt-3 text-xs text-muted">{footer}</div>}
    </Card>
  )
}
