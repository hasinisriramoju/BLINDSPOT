import { Button, Card, StatusIndicator } from '@/components/ui'
import type { DashboardResponse } from '@/types'

interface CompactActionOutcomeStripProps {
  data: DashboardResponse
  onOpenActions: () => void
  onOpenOutcomes: () => void
}

export function CompactActionOutcomeStrip({
  data,
  onOpenActions,
  onOpenOutcomes,
}: CompactActionOutcomeStripProps) {
  const { simulations = [], action_summaries, outcome_summaries, module_availability } = data
  const latestOutcome = outcome_summaries.latest_outcomes[0] ?? null

  // Only count unapproved persisted simulations as "awaiting approval" — never mislabel pending tasks
  const approvedSimIds = new Set(
    action_summaries.tasks.map((t) => t.simulation_id).filter(Boolean)
  )
  const awaitingApprovalCount = simulations.filter(
    (s) => s.simulation_id && !approvedSimIds.has(s.simulation_id)
  ).length

  const outcomeLabel = latestOutcome
    ? latestOutcome.verification_status.replace('_', ' ')
    : 'Awaiting measurement'

  const outcomeTone =
    latestOutcome?.verification_status === 'improved'
      ? 'success'
      : latestOutcome?.verification_status === 'worsened'
      ? 'danger'
      : latestOutcome
      ? 'warning'
      : 'neutral'

  return (
    <Card className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
        <div>
          <p className="text-xs text-muted">Decisions awaiting approval</p>
          <p className="mt-0.5 text-sm font-semibold text-foreground tabular-nums">
            {module_availability.simulator_module || awaitingApprovalCount > 0
              ? awaitingApprovalCount
              : 'None yet'}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted">Assigned tasks (open / active)</p>
          <p className="mt-0.5 text-sm font-semibold text-foreground tabular-nums">
            {action_summaries.total_tasks > 0
              ? `${action_summaries.pending_tasks + action_summaries.in_progress_tasks} active`
              : 'No assigned tasks yet'}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted">Outcome evaluation</p>
          <div className="mt-1">
            <StatusIndicator label={outcomeLabel} tone={outcomeTone} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <Button variant="secondary" onClick={onOpenActions}>
          Review actions &amp; tasks
        </Button>
        <button
          type="button"
          onClick={onOpenOutcomes}
          className="font-medium text-accent hover:underline"
        >
          See what has improved →
        </button>
      </div>
    </Card>
  )
}
