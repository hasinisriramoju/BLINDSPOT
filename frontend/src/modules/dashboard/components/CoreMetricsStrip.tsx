import { MetricCard, MetricExplanation, SectionHeader } from '@/components/ui'
import type { DashboardResponse } from '@/types'
import { formatMetricValue } from '@/modules/dashboard/utils/formatters'

interface CoreMetricsStripProps {
  data: DashboardResponse
}

export function CoreMetricsStrip({ data }: CoreMetricsStripProps) {
  const { primary_metrics, reporting_period } = data
  const windowLabel = `${reporting_period.start_date} to ${reporting_period.end_date}`

  return (
    <section aria-label="Core operational metrics">
      <SectionHeader
        title="Operational Capacity &amp; Blind-Spot Metrics"
        description={`Period: ${windowLabel}. Missing or silent demand never defaults to zero.`}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Active Waiting List"
          value={formatMetricValue(primary_metrics.active_waiting_list.value, '', 'N/A')}
          subtitle={`Source: ${primary_metrics.active_waiting_list.source} · Snapshot`}
          evidenceStatus={primary_metrics.active_waiting_list.evidence_status}
          tooltip="Unique unresolved eligible requests in the active appointment queue."
          href="/simulator"
          hrefLabel="Simulate backlog"
        />

        <MetricCard
          label="Abandoned Booking Attempts"
          value={formatMetricValue(
            primary_metrics.abandoned_booking_attempts.value,
            '',
            'N/A'
          )}
          subtitle={`Source: ${primary_metrics.abandoned_booking_attempts.source} · Possible friction`}
          evidenceStatus={primary_metrics.abandoned_booking_attempts.evidence_status}
          tooltip="Possible access friction only — not verified unmet demand, clinical proof, or combined with anonymous reports."
          tone="warning"
          href="/demand"
          hrefLabel="Inspect unmet demand"
        />

        <MetricCard
          label="Weekly Appointment Capacity"
          value={formatMetricValue(
            primary_metrics.weekly_appointment_capacity.value,
            ' slots/wk',
            'N/A'
          )}
          subtitle={`Source: ${primary_metrics.weekly_appointment_capacity.source}`}
          evidenceStatus={primary_metrics.weekly_appointment_capacity.evidence_status}
          tooltip="Available slots (30-min synthetic assumption, not a recommendation to shorten clinical sessions), distinct from total working hours."
          tone="success"
          href="/human-effort"
          hrefLabel="Inspect staff effort"
        />

        <MetricCard
          label="Silent / Unobserved Demand"
          value={primary_metrics.unknown_demand.value}
          subtitle={`Source: ${primary_metrics.unknown_demand.source} · Never fabricated`}
          evidenceStatus={primary_metrics.unknown_demand.evidence_status}
          tooltip="Students who neither accessed university services nor responded remain Unknown."
        />
      </div>

      <div className="mt-3">
        <MetricExplanation
          title="How these operational metrics are kept distinct"
          explanation="Referrals, active queue requests, abandoned booking attempts, and anonymous voluntary feedback use different units and may overlap. They are never summed into a single student headcount."
          limitation="Current waiting list represents the latest weekly snapshot rather than a multi-month historical queue series."
        />
      </div>
    </section>
  )
}
