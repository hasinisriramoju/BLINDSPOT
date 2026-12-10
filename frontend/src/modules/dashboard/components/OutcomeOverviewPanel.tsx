import { ActionLink, Card, DataModeLabel, SectionHeader, StatusIndicator } from '@/components/ui'
import type { DashboardResponse } from '@/types'
import { formatMetricValue } from '@/modules/dashboard/utils/formatters'

interface OutcomeOverviewPanelProps {
  data: DashboardResponse
}

export function OutcomeOverviewPanel({ data }: OutcomeOverviewPanelProps) {
  const { primary_metrics, outcome_summaries, recoverable_staff_hours } = data
  const latestOutcome = outcome_summaries.latest_outcomes[0] ?? null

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
        action={<ActionLink to="/recovery">Module 07</ActionLink>}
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
              {data.module_availability.simulator_module ? 'Available in M05' : 'Run in Module 05'}
            </strong>
          </p>
          <p className="text-[11px] text-warning">
            Projections depend on stated assumptions and are never claimed as measured outcomes.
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
              Awaiting outcome measurement. Post-intervention records appear only after Module 06 tasks complete and Module 07 evaluates comparable periods.
            </p>
          )}
        </div>
      </div>
    </Card>
  )
}
