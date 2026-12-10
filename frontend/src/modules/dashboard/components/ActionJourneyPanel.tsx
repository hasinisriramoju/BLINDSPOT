import { useState } from 'react'
import { CheckCircle2, Clock, Lock } from 'lucide-react'
import { ActionLink, Card, SectionHeader, StatusIndicator } from '@/components/ui'
import type { DashboardResponse } from '@/types'
import { buildModuleContextLink } from '@/modules/dashboard/utils/contextLinks'

interface ActionJourneyPanelProps {
  data: DashboardResponse
  selectedFindingId?: string | null
}

type StageStatus =
  | 'completed'
  | 'available'
  | 'awaiting_approval'
  | 'awaiting_measurement'
  | 'pending_module'

export function ActionJourneyPanel({
  data,
  selectedFindingId,
}: ActionJourneyPanelProps) {
  const {
    priority_findings,
    simulations = [],
    action_summaries,
    outcome_summaries,
    module_availability,
    reporting_period,
  } = data

  const defaultFindingId = selectedFindingId || priority_findings[0]?.id || 'F001'
  const [activeFindingId, setActiveFindingId] = useState<string>(defaultFindingId)
  const [selectedStageIndex, setSelectedStageIndex] = useState<number>(0)

  const currentFinding =
    priority_findings.find((f) => f.id === activeFindingId) ??
    priority_findings[0] ??
    null

  const targetId = currentFinding?.id ?? activeFindingId

  // Filter strictly by finding_id — never mark completed from unrelated aggregate records
  const linkedSimulations = simulations.filter((s) => s.finding_id === targetId)
  const linkedTasks = action_summaries.tasks.filter((t) => t.finding_id === targetId)
  const linkedOutcomes = outcome_summaries.latest_outcomes.filter(
    (o) => o.finding_id === targetId
  )

  const hasEvidence = Boolean(currentFinding && currentFinding.evidence_ids.length > 0)
  const hasSimulation = linkedSimulations.length > 0
  const hasTask = linkedTasks.length > 0
  const hasInProgressOrDone = linkedTasks.some(
    (t) => t.status === 'in_progress' || t.status === 'completed'
  )
  const hasCompletedTask = linkedTasks.some((t) => t.status === 'completed')
  const hasOutcomeRecord = linkedOutcomes.length > 0
  const hasVerifiedOutcome = linkedOutcomes.some((o) =>
    ['improved', 'no_improvement', 'worsened'].includes(o.verification_status)
  )
  const needsReassessment = linkedOutcomes.some(
    (o) =>
      o.verification_status === 'no_improvement' ||
      o.verification_status === 'worsened'
  )

  const stages: {
    label: string
    owner: string
    status: StageStatus
    detail: string
  }[] = [
    {
      label: 'Detected',
      owner: 'Module 01 & 03',
      status: currentFinding ? 'completed' : 'pending_module',
      detail: currentFinding
        ? `Finding ${currentFinding.id} detected from aggregated institutional records.`
        : 'No matching finding detected in this reporting window.',
    },
    {
      label: 'Evidence reviewed',
      owner: 'Evidence Layer / M02',
      status:
        module_availability.demand_module && hasEvidence
          ? 'completed'
          : hasEvidence
          ? 'available'
          : 'pending_module',
      detail: module_availability.demand_module
        ? `Validated evidence attached for ${targetId}.`
        : 'Evidence summaries visible; full Module 02/03 validation pending teammate merge.',
    },
    {
      label: 'Simulated',
      owner: 'Module 05 (Member 3)',
      status: hasSimulation
        ? 'completed'
        : module_availability.simulator_module
        ? 'available'
        : 'pending_module',
      detail: hasSimulation
        ? `${linkedSimulations.length} persisted simulation(s) linked to ${targetId}.`
        : module_availability.simulator_module
        ? `Module 05 ready; run and persist a simulation for ${targetId}.`
        : `No persisted simulation for ${targetId}; Module 05 awaiting teammate merge.`,
    },
    {
      label: 'Awaiting approval',
      owner: 'Director of Wellbeing',
      status: hasTask
        ? 'completed'
        : hasSimulation
        ? 'awaiting_approval'
        : 'pending_module',
      detail: hasTask
        ? `Human approval recorded for ${targetId}.`
        : 'Requires explicit human approval before any institutional action is created.',
    },
    {
      label: 'Assigned',
      owner: 'Module 06 (Member 4)',
      status: hasTask
        ? 'completed'
        : module_availability.ticketing_module
        ? 'available'
        : 'pending_module',
      detail: hasTask
        ? `${linkedTasks.length} linked institutional task(s) assigned.`
        : 'Pending approved simulation and Module 06 ticket creation.',
    },
    {
      label: 'In progress',
      owner: 'Assigned Department',
      status: hasInProgressOrDone ? 'completed' : 'pending_module',
      detail: hasInProgressOrDone
        ? 'Department execution is underway or completed.'
        : 'Awaiting department task start.',
    },
    {
      label: 'Implemented',
      owner: 'Module 06 (Member 4)',
      status: hasCompletedTask ? 'completed' : 'pending_module',
      detail: hasCompletedTask
        ? 'Task marked completed. Completion does not automatically establish student impact.'
        : 'Task implementation not yet completed.',
    },
    {
      label: 'Under evaluation',
      owner: 'Module 07 (Member 4)',
      status: hasOutcomeRecord
        ? 'completed'
        : hasCompletedTask
        ? 'awaiting_measurement'
        : 'pending_module',
      detail: hasOutcomeRecord
        ? 'Post-intervention window measurements linked for evaluation.'
        : 'Awaiting post-intervention measurement period in Module 07.',
    },
    {
      label: needsReassessment ? 'Reassessment required' : 'Effective outcome',
      owner: 'Module 07 → M01',
      status: hasVerifiedOutcome
        ? 'completed'
        : hasOutcomeRecord
        ? 'awaiting_measurement'
        : 'pending_module',
      detail: hasVerifiedOutcome
        ? 'Outcome classification verified from comparable before/after measurements.'
        : 'Outcome classification remains pending until verified measurements exist.',
    },
  ]

  const activeStage = stages[selectedStageIndex] ?? stages[0]
  const ticketingUrl = buildModuleContextLink('/ticketing', {
    finding_id: targetId,
    department_id: currentFinding?.affected_department_ids[0] ?? 'D001',
    simulation_id: linkedSimulations[0]?.simulation_id ?? null,
    task_id: linkedTasks[0]?.task_id ?? null,
    start_date: reporting_period.start_date,
    end_date: reporting_period.end_date,
  })

  return (
    <Card className="space-y-4">
      <SectionHeader
        title="Institutional Action Journey"
        description="Workflow completion is tracked strictly per linked finding (Finding → Evidence → Simulation → Approval → Task → Outcome)."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {priority_findings.length > 0 && (
              <label className="inline-flex items-center gap-1.5 text-xs text-muted">
                <span>Finding:</span>
                <select
                  aria-label="Select finding for action journey"
                  value={targetId}
                  onChange={(e) => setActiveFindingId(e.target.value)}
                  className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-foreground"
                >
                  {priority_findings.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.id} · {f.title.slice(0, 34)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <ActionLink to={ticketingUrl} variant="button">
              Reverse Ticketing
            </ActionLink>
          </div>
        }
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
                  stage.status === 'completed'
                    ? 'border-green-200 bg-green-50/70 text-foreground'
                    : stage.status === 'available' || stage.status === 'awaiting_approval'
                    ? 'border-accent/60 bg-accent/5 text-foreground'
                    : 'border-border bg-background/50 text-muted hover:bg-background'
                }`}
              >
                {stage.status === 'completed' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                ) : stage.status === 'available' ||
                  stage.status === 'awaiting_approval' ||
                  stage.status === 'awaiting_measurement' ? (
                  <Clock className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                ) : (
                  <Lock className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
                )}
                <span className="font-medium leading-tight">{stage.label}</span>
              </button>
            </li>
          )
        })}
      </ol>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background/60 px-4 py-2.5 text-xs">
        <div>
          <span className="font-semibold text-foreground">{activeStage.label}</span>
          <span className="mx-1.5 text-muted">·</span>
          <span className="text-accent">{activeStage.owner}</span>
          <p className="mt-0.5 text-muted">{activeStage.detail}</p>
        </div>
        <StatusIndicator
          label={activeStage.status.replaceAll('_', ' ')}
          tone={
            activeStage.status === 'completed'
              ? 'success'
              : activeStage.status === 'pending_module'
              ? 'neutral'
              : 'warning'
          }
        />
      </div>

      {linkedTasks.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background/50 px-4 py-3 text-xs text-muted">
          <span>
            No human-approved institutional tasks exist for <strong>{targetId}</strong> yet. Simulation and authorized approval in Modules 05–06 are required before ticket creation.
          </span>
          <StatusIndicator label="Awaiting approval" tone="neutral" />
        </div>
      ) : (
        <div className="space-y-2">
          {linkedTasks.map((task) => (
            <div
              key={task.task_id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2.5 text-xs"
            >
              <div className="space-y-0.5">
                <div>
                  <span className="font-mono text-muted">{task.task_id}</span>{' '}
                  <strong className="text-foreground">{task.title}</strong>
                  {task.external_ticket_id && (
                    <span className="ml-2 rounded bg-background px-1.5 py-0.5 font-mono text-[11px] text-primary">
                      SN: {task.external_ticket_id}
                    </span>
                  )}
                </div>
                <p className="text-muted">
                  Dept: {task.department_id} · Due: {task.due_date}
                  {task.outcome_review_date
                    ? ` · Review: ${task.outcome_review_date}`
                    : ''}
                  {' · '}
                  Mode: {task.integration_mode || 'mock'}
                </p>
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
