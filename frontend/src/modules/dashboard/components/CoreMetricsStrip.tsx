import { useState } from 'react'
import { ActionLink, Card, EvidenceStatus, MetricExplanation, SectionHeader } from '@/components/ui'
import type { DashboardResponse } from '@/types'
import { formatMetricValue } from '@/modules/dashboard/utils/formatters'

interface CoreMetricsStripProps {
  data: DashboardResponse
}

type MetricKey = 'queue' | 'abandoned' | 'capacity' | 'unknown'

export function CoreMetricsStrip({ data }: CoreMetricsStripProps) {
  const { primary_metrics, reporting_period } = data
  const windowLabel = `${reporting_period.start_date} to ${reporting_period.end_date}`
  const [selectedMetric, setSelectedMetric] = useState<MetricKey>('queue')

  const items = [
    {
      key: 'queue' as const,
      label: 'Active Waiting List',
      value: formatMetricValue(primary_metrics.active_waiting_list.value, '', 'N/A'),
      subtitle: 'Current active queue',
      status: primary_metrics.active_waiting_list.evidence_status,
      source: primary_metrics.active_waiting_list.source,
      explanation:
        'Unique unresolved eligible requests already in the active appointment queue (point-in-time snapshot, not historical queue history).',
      link: '/simulator',
      linkLabel: 'Compare capacity solutions',
    },
    {
      key: 'abandoned' as const,
      label: 'Abandoned Booking Attempts',
      value: formatMetricValue(
        primary_metrics.abandoned_booking_attempts.value,
        '',
        'N/A'
      ),
      subtitle: 'Possible access friction',
      status: primary_metrics.abandoned_booking_attempts.evidence_status,
      source: primary_metrics.abandoned_booking_attempts.source,
      explanation:
        'Booking attempts exited before completion during this window. Possible access friction only — never combined with anonymous reports or treated as verified clinical demand.',
      link: '/demand',
      linkLabel: 'Explore overlooked demand',
    },
    {
      key: 'capacity' as const,
      label: 'Weekly Appointment Capacity',
      value: formatMetricValue(
        primary_metrics.weekly_appointment_capacity.value,
        ' slots/wk',
        'N/A'
      ),
      subtitle: 'Available clinical slots',
      status: primary_metrics.weekly_appointment_capacity.evidence_status,
      source: primary_metrics.weekly_appointment_capacity.source,
      explanation:
        'Available first-appointment slots (30-min synthetic assumption, not a recommendation to shorten sessions), distinct from total staff working hours.',
      link: '/human-effort',
      linkLabel: 'Review department workload',
    },
    {
      key: 'unknown' as const,
      label: 'Silent / Unobserved Demand',
      value: primary_metrics.unknown_demand.value ?? 'Unknown',
      subtitle: 'Never fabricated as zero',
      status: primary_metrics.unknown_demand.evidence_status,
      source: primary_metrics.unknown_demand.source,
      explanation:
        'Students who neither accessed services nor submitted voluntary feedback remain Unknown (null). Missing evidence is never reported as zero.',
      link: '/governance',
      linkLabel: 'Read data governance rules',
    },
  ]

  const activeItem = items.find((i) => i.key === selectedMetric) ?? items[0]

  return (
    <section aria-label="Core operational metrics" className="space-y-4">
      <SectionHeader
        title="Operational Capacity &amp; Blind-Spot Metrics"
        description={`Period: ${windowLabel}. Select any metric card to inspect its definition, source, and next action.`}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item) => {
          const isSelected = item.key === selectedMetric
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setSelectedMetric(item.key)}
              className={`flex flex-col justify-between rounded-xl border bg-surface p-4 text-left transition-colors motion-reduce:transition-none ${
                isSelected
                  ? 'border-accent ring-2 ring-accent/20'
                  : 'border-border hover:border-slate-300 hover:bg-background/40'
              }`}
            >
              <div className="flex w-full items-start justify-between gap-2">
                <span className="text-xs font-medium text-muted">{item.label}</span>
                <EvidenceStatus status={item.status} />
              </div>
              <p
                className={`mt-2 text-2xl font-semibold tabular-nums ${
                  item.value === 'Unknown' ? 'italic text-muted' : 'text-foreground'
                }`}
              >
                {item.value}
              </p>
              <p className="mt-1 text-xs text-muted">{item.subtitle}</p>
            </button>
          )
        })}
      </div>

      <Card className="flex flex-col justify-between gap-3 bg-background/50 sm:flex-row sm:items-center">
        <div className="space-y-1 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="text-foreground">{activeItem.label}</strong>
            <span className="text-muted">· Source: {activeItem.source}</span>
          </div>
          <p className="text-muted">{activeItem.explanation}</p>
        </div>
        <ActionLink to={activeItem.link} variant="button" className="shrink-0">
          {activeItem.linkLabel}
        </ActionLink>
      </Card>

      <MetricExplanation
        title="Why these metrics are never summed together"
        explanation="Referrals, active queue requests, abandoned booking attempts, and anonymous voluntary feedback represent different units and may overlap. Keeping them separate prevents double-counting students."
      />
    </section>
  )
}
