import { AlertOctagon, AlertTriangle, Info } from 'lucide-react'
import type { PriorityLevel } from '@/types'
import { cn } from '@/lib/utils'

interface PriorityIndicatorProps {
  priority: PriorityLevel
  className?: string
}

const PRIORITY_META: Record<
  PriorityLevel,
  { label: string; style: string; Icon: typeof AlertOctagon }
> = {
  high: {
    label: 'High priority',
    style: 'bg-red-50 text-danger border-red-200',
    Icon: AlertOctagon,
  },
  medium: {
    label: 'Medium priority',
    style: 'bg-amber-50 text-warning border-amber-200',
    Icon: AlertTriangle,
  },
  low: {
    label: 'Low priority',
    style: 'bg-slate-100 text-slate-700 border-border',
    Icon: Info,
  },
}

export function PriorityIndicator({ priority, className }: PriorityIndicatorProps) {
  const { label, style, Icon } = PRIORITY_META[priority]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium',
        style,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  )
}
