import { Database, FlaskConical, LineChart, Plug } from 'lucide-react'
import type { DataMode } from '@/types'
import { cn } from '@/lib/utils'

interface DataModeLabelProps {
  mode: DataMode
  className?: string
}

const MODE_META: Record<
  DataMode,
  { label: string; style: string; Icon: typeof FlaskConical }
> = {
  synthetic: {
    label: 'Synthetic dataset',
    style: 'bg-slate-100 text-slate-700 border-border',
    Icon: FlaskConical,
  },
  projected: {
    label: 'Simulated projection',
    style: 'bg-amber-50 text-warning border-amber-200',
    Icon: LineChart,
  },
  observed: {
    label: 'Observed record',
    style: 'bg-green-50 text-success border-green-200',
    Icon: Database,
  },
  mock: {
    label: 'Mock ServiceNow',
    style: 'bg-slate-100 text-primary border-border',
    Icon: Plug,
  },
}

export function DataModeLabel({ mode, className }: DataModeLabelProps) {
  const { label, style, Icon } = MODE_META[mode]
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
