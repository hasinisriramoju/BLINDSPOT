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
  const { action_summaries, outcome_summaries } = data
  const latestOutcome = outcome_summaries.latest_outcomes[0] ?? null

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
          <p className="text-xs text-muted">Actions awaiting approval</p>
          <p className="mt-0.5 text-lg font-semibold text-foreground tabular-nums">
            {action_summaries.pending_tasks}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted">Interventions in progress</p>
          <p className="mt-0.5 text-lg font-semibold text-foreground tabular-nums">
            {action_summaries.in_progress_tasks}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted">Outcome evaluation</p>
          <div className="mt-1">
            <StatusIndicator label={outcomeLabel} tone={outcomeTone} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={onOpenActions}>
          Review pending decisions &amp; tasks
        </Button>
        <Button variant="secondary" onClick={onOpenOutcomes}>
          See what has improved
        </Button>
      </div>
    </Card>
  )
}
