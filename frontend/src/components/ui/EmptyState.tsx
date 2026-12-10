import type { ReactNode } from 'react'
import { Inbox } from 'lucide-react'
import { Card } from './Card'

interface EmptyStateProps {
  title: string
  description: string
  action?: ReactNode
  compact?: boolean
}

export function EmptyState({
  title,
  description,
  action,
  compact = false,
}: EmptyStateProps) {
  const content = (
    <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
      <Inbox className="h-7 w-7 text-muted" aria-hidden="true" />
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="max-w-md text-xs text-muted">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  )

  return compact ? content : <Card>{content}</Card>
}
