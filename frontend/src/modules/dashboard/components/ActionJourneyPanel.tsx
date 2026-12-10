import { useState } from 'react'
import { CheckCircle2, Circle, Clock } from 'lucide-react'
import { ActionLink, Card, SectionHeader, StatusIndicator } from '@/components/ui'
import type { DashboardResponse } from '@/types'

interface ActionJourneyPanelProps {
  data: DashboardResponse
}

export function ActionJourneyPanel({ data }: ActionJourneyPanelProps) {
  const { action_summaries, outcome_summaries, module_availability, priority_findings } = data
  const [selectedStageIndex, setSelectedStageIndex] = useState<number>(0)

  const hasFindings = priority_findings.length > 0
  const hasTasks = action_summaries.total_tasks > 0
  const hasInProgress = action_summaries.in_progress_tasks > 0
  const hasCompleted = action_summaries.completed_tasks > 0
  const hasOutcomes = outcome_summaries.total_outcomes > 0
  const hasEffective = outcome_summaries.improved_count > 0
  const needsReassessment =
    outcome_summaries.no_improvement_count > 0 || outcome_summaries.worsened_count > 0

  const stages = [
    {
      label: 'Detected',
      owner: 'Module 01 & 03',
      detail: 'Operational bottlenecks and demand gaps surfaced from shared records.',
      state: hasFindings ? 'done' : 'pending',
    },
    {
      label: 'Evidence reviewed',
      owner: 'Evidence Layer / M02',
      detail: 'Sources deduplicated and flagged for conflicts (e.g., E004) or low sample size.',
      state: hasFindings ? 'active' : 'pending',
    },
    {
      label: 'Simulated',
      owner: 'Module 05 (Member 3)',
      detail: 'Capacity-aware intervention simulated and persisted before approval.',
      state: module_availability.simulator_module ? 'done' : 'pending',
    },
    {
      label: 'Awaiting approval',
      owner: 'Director of Wellbeing',
      detail: 'Mandatory human approval gate; no institutional changes auto-execute.',
      state: hasTasks ? 'done' : 'pending',
    },
    {
      label: 'Assigned',
      owner: 'Module 06 (Member 4)',
      detail: 'Approved simulation converted into an accountable institutional ticket.',
      state: hasTasks ? 'done' : 'pending',
    },
    {
      label: 'In progress',
      owner: 'Assigned Department',
      detail: 'Department executes operational process or capacity change.',
      state: hasInProgress || hasCompleted ? 'done' : 'pending',
    },
    {
      label: 'Implemented',
      owner: 'Module 06 (Member 4)',
      detail: 'Task marked completed; does not automatically establish student impact.',
      state: hasCompleted ? 'done' : 'pending',
    },
    {
      label: 'Under evaluation',
      owner: 'Module 07 (Member 4)',
      detail: 'Post-intervention period compared against baseline wait & abandoned attempts.',
      state: hasOutcomes ? 'done' : 'pending',
    },
    {
      label: needsReassessment ? 'Reassessment required' : 'Effective outcome',
      owner: 'Module 07 -> M01',
      detail: 'Verified outcome feeds back into the Command Center.',
      state: hasEffective || needsReassessment ? 'done' : 'pending',
    },
  ] as const

  const activeStage = stages[selectedStageIndex] ?? stages[0]

  return (
    <Card className="space-y-4">
      <SectionHeader
        title="Institutional Action Journey"
        description="End-to-end decision chain from validated problem to verified access recovery. Select a stage to inspect ownership."
        action={<ActionLink to="/ticketing">Reverse Ticketing</ActionLink>}
      />

      <ol
        aria-label="Institutional action workflow stages"
        className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-9"
      >
        {stages.map((stage, idx) => {
          const isSelected = idx === selectedStageIndex
          return (
            <li key={stage.label}>
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedStageIndex(idx)}
                className={`flex w-full items-center gap-2 rounded-lg border p-2.5 text-left text-xs transition-colors motion-reduce:transition-none lg:h-full lg:flex-col lg:items-start ${
                  isSelected ? 'ring-2 ring-accent/30 ' : ''
                }${
                  stage.state === 'done'
                    ? 'border-green-200 bg-green-50/70 text-foreground'
                    : stage.state === 'active'
                    ? 'border-accent bg-accent/5 text-foreground'
                    : 'border-border bg-background/50 text-muted hover:bg-background'
                }`}
              >
                {stage.state === 'done' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                ) : stage.state === 'active' ? (
                  <Clock className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                )}
                <span className="font-medium leading-tight">{stage.label}</span>
              </button>
            </li>
          )
        })}
      </ol>

      <div className="rounded-lg border border-border bg-background/60 px-4 py-2.5 text-xs">
        <span className="font-semibold text-foreground">{activeStage.label}</span>
        <span className="mx-1.5 text-muted">·</span>
        <span className="text-accent">{activeStage.owner}</span>
        <p className="mt-0.5 text-muted">{activeStage.detail}</p>
      </div>

      {action_summaries.tasks.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background/50 px-4 py-3 text-xs text-muted">
          <span>
            No human-approved institutional tasks exist yet. Approve a simulated intervention in Module 05/06 to create an accountable ticket.
          </span>
          <StatusIndicator label="Awaiting approval" tone="neutral" />
        </div>
      ) : (
        <div className="space-y-2">
          {action_summaries.tasks.map((task) => (
            <div
              key={task.task_id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-xs"
            >
              <div>
                <span className="font-mono text-muted">{task.task_id}</span>{' '}
                <strong className="text-foreground">{task.title}</strong>
                <span className="ml-2 text-muted">
                  Dept: {task.department_id} · Due: {task.due_date}
                </span>
              </div>
              <StatusIndicator
                label={task.status}
                tone={task.status === 'completed' ? 'success' : 'warning'}
              />
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}
