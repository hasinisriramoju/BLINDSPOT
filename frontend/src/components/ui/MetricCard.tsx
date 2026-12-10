import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import type { Confidence, EvidenceClassification } from '@/types'
import { cn } from '@/lib/utils'
import { Card } from './Card'
import { EvidenceStatus } from './EvidenceStatus'
import { AccessibleTooltip } from './AccessibleTooltip'

interface MetricCardProps {
  label: string
  value: string | number | null | undefined
  subtitle?: string
  trend?: ReactNode
  evidenceStatus?: EvidenceClassification
  confidence?: Confidence
  tooltip?: string
  href?: string
  hrefLabel?: string
  tone?: 'default' | 'success' | 'warning' | 'danger'
  className?: string
}

const TONE_VALUE: Record<NonNullable<MetricCardProps['tone']>, string> = {
  default: 'text-foreground',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
}

export function MetricCard({
  label,
  value,
  subtitle,
  trend,
  evidenceStatus,
  confidence,
  tooltip,
  href,
  hrefLabel = 'Explore',
  tone = 'default',
  className,
}: MetricCardProps) {
  const isUnknown = value === null || value === undefined || value === ''
  const displayValue = isUnknown ? 'Unknown' : value

  return (
    <Card className={cn('flex flex-col justify-between gap-3', className)}>
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-muted">
            {label}
            {tooltip && <AccessibleTooltip content={tooltip} label={`About ${label}`} />}
          </span>
          {evidenceStatus && (
            <EvidenceStatus status={evidenceStatus} confidence={confidence} />
          )}
        </div>

        <div className="mt-2 flex items-baseline gap-2">
          <p
            className={cn(
              'text-2xl font-semibold tracking-tight',
              isUnknown ? 'text-muted italic' : TONE_VALUE[tone]
            )}
          >
            {displayValue}
          </p>
          {trend && <span className="text-xs font-medium">{trend}</span>}
        </div>

        {subtitle && (
          <p className="mt-1 text-xs text-muted">{subtitle}</p>
        )}
      </div>

      {href && (
        <Link
          to={href}
          className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
        >
          <span>{hrefLabel}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      )}
    </Card>
  )
}
