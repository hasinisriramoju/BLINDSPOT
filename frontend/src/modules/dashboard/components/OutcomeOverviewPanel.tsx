import { ActionLink, Card, DataModeLabel, SectionHeader, StatusIndicator } from '@/components/ui'
import type { DashboardResponse } from '@/types'
import { formatMetricValue } from '@/modules/dashboard/utils/formatters'
import { buildModuleContextLink } from '@/modules/dashboard/utils/contextLinks'

interface OutcomeOverviewPanelProps {
  data: DashboardResponse
}

export function OutcomeOverviewPanel({ data }: OutcomeOverviewPanelProps) {
  const { primary_metrics, outcome_summaries, recoverable_staff_hours, reporting_period } = data
  const latestOutcome = outcome_summaries.latest_outcomes[0] ?? null
  const recoveryUrl = buildModuleContextLink('/recovery', {
    finding_id: latestOutcome?.finding_id ?? data.priority_findings[0]?.id ?? 'F001',
    department_id: data.effort_summary.department_id,
    intervention_id: latestOutcome?.intervention_id ?? null,
    outcome_id: latestOutcome?.outcome_id ?? null,
    start_date: reporting_period.start_date,
    end_date: reporting_period.end_date,
  })

  const outcomeTone =
    latestOutcome?.verification_status === 'improved'
      ? 'success'
      : latestOutcome?.verification_status === 'worsened'
      ? 'danger'
      : latestOutcome
      ? 'warning'
      : 'neutral'

  const outcomeLabel = latestOutcome
    ? latestOutcome.verification_status.replace('_', ' ')
    : 'Awaiting outcome measurement'

  return (
    <Card className="space-y-4">
      <SectionHeader
        title="Demand Recovery &amp; Outcome Overview"
        description="Strictly separates baseline measurements, simulated projections, and observed post-intervention outcomes."
        action={<ActionLink to={recoveryUrl}>Open Access Recovery</ActionLink>}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background/60 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-foreground">Outcome status:</span>
          <StatusIndicator label={outcomeLabel} tone={outcomeTone} />
        </div>
        <DataModeLabel mode={latestOutcome ? 'synthetic' : 'projected'} />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
        <div className="rounded-xl border border-border p-4 space-y-2">
          <p className="font-semibold text-foreground">Baseline (Observed Synthetic)</p>
          <p className="text-muted">
            First-appointment wait:{' '}
            <strong className="text-foreground tabular-nums">
              {formatMetricValue(primary_metrics.typical_first_appointment_wait.value, ' days')}
            </strong>
          </p>
          <p className="text-muted">
            Active backlog:{' '}
            <strong className="text-foreground tabular-nums">
              {formatMetricValue(primary_metrics.active_waiting_list.value)}
            </strong>
          </p>
          <p className="text-muted">
            Weekly capacity:{' '}
            <strong className="text-foreground tabular-nums">
              {formatMetricValue(primary_metrics.weekly_appointment_capacity.value, ' slots')}
            </strong>
          </p>
        </div>

        <div className="rounded-xl border border-border p-4 space-y-2">
          <p className="font-semibold text-foreground">Projected (Simulated Option)</p>
          <p className="text-muted">
            Recoverable admin time:{' '}
            <strong className="text-foreground tabular-nums">
              {formatMetricValue(recoverable_staff_hours.value, ' hrs/wk')}
            </strong>
          </p>
          <p className="text-muted">
            Simulation status:{' '}
            <strong className="text-foreground">
              {data.module_availability.simulator_module ? 'Available in Simulator' : 'Run in Solution Simulator'}
            </strong>
          </p>
          <p className="text-[11px] text-warning">
            Projected outcomes are estimates based on stated assumptions, never measured improvements.
          </p>
        </div>

        <div className="rounded-xl border border-border p-4 space-y-2">
          <p className="font-semibold text-foreground">Observed (Post-Intervention)</p>
          {latestOutcome ? (
            <>
              <p className="text-muted">
                After wait:{' '}
                <strong className="text-foreground tabular-nums">
                  {formatMetricValue(latestOutcome.after_wait_days, ' days')}
                </strong>
              </p>
              <p className="text-muted">
                After abandoned attempts:{' '}
                <strong className="text-foreground tabular-nums">
                  {formatMetricValue(latestOutcome.after_abandoned_attempts)}
                </strong>
              </p>
            </>
          ) : (
            <p className="text-muted">
              Awaiting outcome measurement. Post-intervention records appear only after approved tasks complete and comparable post-action periods are evaluated.
            </p>
          )}
        </div>
      </div>
    </Card>
  )
}
