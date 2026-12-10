import { CheckCircle2, Clock, MinusCircle, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

export type IndicatorTone = 'neutral' | 'success' | 'warning' | 'danger'

interface StatusIndicatorProps {
  label: string
  tone?: IndicatorTone
  className?: string
}

const TONE_META: Record<
  IndicatorTone,
  { style: string; Icon: typeof CheckCircle2 }
> = {
  neutral: {
    style: 'bg-slate-100 text-slate-700 border-border',
    Icon: MinusCircle,
  },
  success: {
    style: 'bg-green-50 text-success border-green-200',
    Icon: CheckCircle2,
  },
  warning: {
    style: 'bg-amber-50 text-warning border-amber-200',
    Icon: Clock,
  },
  danger: {
    style: 'bg-red-50 text-danger border-red-200',
    Icon: XCircle,
  },
}

export function StatusIndicator({
  label,
  tone = 'neutral',
  className,
}: StatusIndicatorProps) {
  const { style, Icon } = TONE_META[tone]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-medium',
        style,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  )
}
