import { CheckCircle2, Eye, HelpCircle, Search } from 'lucide-react'
import type { Confidence, EvidenceClassification } from '@/types'
import { cn } from '@/lib/utils'

interface EvidenceStatusProps {
  status: EvidenceClassification
  confidence?: Confidence
  className?: string
}

const STATUS_META: Record<
  EvidenceClassification,
  { label: string; style: string; Icon: typeof CheckCircle2 }
> = {
  observed: {
    label: 'Observed',
    style: 'bg-green-50 text-success border-green-200',
    Icon: CheckCircle2,
  },
  estimated: {
    label: 'Estimated',
    style: 'bg-sky-50 text-primary border-sky-200',
    Icon: Eye,
  },
  possible: {
    label: 'Possible signal',
    style: 'bg-amber-50 text-warning border-amber-200',
    Icon: Search,
  },
  unknown: {
    label: 'Unknown',
    style: 'bg-slate-100 text-muted border-border',
    Icon: HelpCircle,
  },
}

export function EvidenceStatus({
  status,
  confidence,
  className,
}: EvidenceStatusProps) {
  const { label, style, Icon } = STATUS_META[status]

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
      {confidence && (
        <span className="border-l border-current/25 pl-1.5 opacity-85">
          {confidence} confidence
        </span>
      )}
    </span>
  )
}
