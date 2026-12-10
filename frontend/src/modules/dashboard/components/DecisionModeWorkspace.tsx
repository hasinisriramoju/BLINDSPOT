import { ArrowLeft, ArrowRight, CheckCircle2, Search, ShieldCheck } from 'lucide-react'
import {
  ActionLink,
  Button,
  Card,
  DataModeLabel,
  EvidenceStatus,
  InsufficientEvidenceState,
  PriorityIndicator,
  StatusIndicator,
} from '@/components/ui'
import type { DashboardResponse, Finding } from '@/types'
import type { DecisionStage } from '@/modules/dashboard/hooks/useDashboardData'
import { buildModuleContextLink } from '@/modules/dashboard/utils/contextLinks'
import { formatMetricValue, formatProblemLabel } from '@/modules/dashboard/utils/formatters'
import { LensInvestigationPanel } from '@/modules/dashboard/components/LensInvestigationPanel'
import { HumanEffortOverview } from '@/modules/dashboard/components/HumanEffortOverview'
import { OutcomeOverviewPanel } from '@/modules/dashboard/components/OutcomeOverviewPanel'

interface DecisionModeWorkspaceProps {
  data: DashboardResponse
  finding: Finding | null
  stage: DecisionStage
  departmentId: string
  onSelectDepartment: (deptId: string) => void
  onSelectStage: (stage: DecisionStage) => void
  onSelectFinding: (findingId: string) => void
  onInspectEvidence: (findingId: string) => void
  onExit: () => void
}

const STAGES: {
  id: DecisionStage
  label: string
  moduleHint: string
  nextActionLabel: string
}[] = [
  {
    id: 'discover',
    label: '1. Discover',
    moduleHint: "Today's Overview",
    nextActionLabel: 'Examine supporting evidence',
  },
  {
    id: 'validate',
    label: '2. Validate',
    moduleHint: 'Invisible Demand',
    nextActionLabel: 'Understand the causes',
  },
  {
    id: 'understand',
    label: '3. Understand',
    moduleHint: 'Human Effort',
    nextActionLabel: 'Compare possible interventions',
  },
  {
    id: 'simulate',
    label: '4. Simulate',
    moduleHint: 'Compare Solutions',
    nextActionLabel: 'Review proposed action',
  },
  {
    id: 'approve',
    label: '5. Approve',
    moduleHint: 'Institutional Actions',
    nextActionLabel: 'Evaluate the outcome',
  },
  {
    id: 'verify',
    label: '6. Verify',
    moduleHint: 'Access Recovery',
    nextActionLabel: "Return to Today's Overview",
  },
]

export function DecisionModeWorkspace({
  data,
  finding,
  stage,
  departmentId,
  onSelectDepartment,
  onSelectStage,
  onSelectFinding,
  onInspectEvidence,
  onExit,
}: DecisionModeWorkspaceProps) {
  const activeFinding = finding ?? data.priority_findings[0] ?? null
  const activeFindingId = activeFinding?.id ?? 'F001'
  const activeDept = activeFinding?.affected_department_ids[0] ?? departmentId

  const linkedSimulations = (data.simulations ?? []).filter(
    (s) => s.finding_id === activeFindingId
  )
  const linkedTasks = data.action_summaries.tasks.filter(
    (t) => t.finding_id === activeFindingId
  )
  const linkedOutcomes = data.outcome_summaries.latest_outcomes.filter(
    (o) => o.finding_id === activeFindingId
  )

  const ctxParams = {
    finding_id: activeFindingId,
    department_id: activeDept,
    simulation_id: linkedSimulations[0]?.simulation_id ?? null,
    task_id: linkedTasks[0]?.task_id ?? null,
    outcome_id: linkedOutcomes[0]?.outcome_id ?? null,
    start_date: data.reporting_period.start_date,
    end_date: data.reporting_period.end_date,
  }

  const stageIndex = STAGES.findIndex((s) => s.id === stage)
  const currentStageMeta = STAGES[stageIndex] ?? STAGES[0]
  const prevStage = stageIndex > 0 ? STAGES[stageIndex - 1] : null
  const nextStage = stageIndex < STAGES.length - 1 ? STAGES[stageIndex + 1] : null

  return (
    <div className="space-y-5">
      {/* Decision Mode Top Bar */}
      <Card className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="secondary" onClick={onExit}>
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Exit Guided Investigation
            </Button>

            {data.priority_findings.length > 0 && (
              <label className="inline-flex items-center gap-1.5 text-xs text-muted">
                <span>Focus:</span>
                <select
                  aria-label="Switch finding in Decision Mode"
                  value={activeFindingId}
                  onChange={(e) => onSelectFinding(e.target.value)}
                  className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground"
                >
                  {data.priority_findings.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.id} · {item.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <DataModeLabel mode={data.data_mode} />
            {activeFinding && (
              <Button
                variant="secondary"
                onClick={() => onInspectEvidence(activeFinding.id)}
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                View Supporting Evidence
              </Button>
            )}
          </div>
        </div>

        {/* 6-Stage Horizontal Stepper (tracks exploration, not institutional completion) */}
        <nav aria-label="Decision Mode stages">
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {STAGES.map((item, idx) => {
              const isCurrent = item.id === stage
              const isVisited = idx < stageIndex
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={isCurrent ? 'step' : undefined}
                    onClick={() => onSelectStage(item.id)}
                    className={`flex w-full flex-col rounded-lg border px-3 py-2 text-left transition-colors duration-150 motion-reduce:transition-none ${
                      isCurrent
                        ? 'border-accent bg-accent text-white'
                        : isVisited
                        ? 'border-accent/40 bg-accent/5 text-foreground hover:bg-accent/10'
                        : 'border-border bg-background/50 text-muted hover:bg-background hover:text-foreground'
                    }`}
                  >
                    <span className="flex items-center justify-between text-xs font-semibold">
                      <span>{item.label}</span>
                      {isVisited && (
                        <CheckCircle2
                          className="h-3.5 w-3.5"
                          aria-label="Visited in exploration"
                        />
                      )}
                    </span>
                    <span
                      className={`mt-0.5 text-[11px] ${
                        isCurrent ? 'text-white/85' : 'text-muted'
                      }`}
                    >
                      {item.moduleHint}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>
      </Card>

      {/* Active Stage Content */}
      {!activeFinding ? (
        <InsufficientEvidenceState
          title="No finding selected"
          description="No institutional findings are available for the selected reporting period."
        />
      ) : (
        <div className="transition-opacity duration-200 motion-reduce:transition-none">
          {stage === 'discover' && (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                    Stage 1 · Discover
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-foreground">
                    What is the institutional problem and why does it matter?
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    <strong>Why this matters:</strong> Confirm the scope and urgency of the bottleneck before reviewing raw evidence or committing staff resources.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <EvidenceStatus
                    status={activeFinding.evidence_status}
                    confidence={activeFinding.confidence}
                  />
                  <PriorityIndicator priority={activeFinding.priority} />
                </div>
              </div>

              <div className="rounded-xl border border-border bg-background/50 p-4 space-y-2">
                <p className="text-base font-semibold text-foreground">
                  {activeFinding.id} · {activeFinding.title}
                </p>
                <p className="text-sm leading-relaxed text-muted">
                  {activeFinding.description}
                </p>
                <p className="text-xs text-foreground">
                  <strong>Official problem alignment:</strong>{' '}
                  {formatProblemLabel(activeFinding.problem_type)} ·{' '}
                  <strong>Affected scope:</strong>{' '}
                  {activeFinding.affected_department_ids.join(', ')} (not automatically
                  university-wide across all 12 departments).
                </p>
                {activeFinding.why_attention_needed && (
                  <p className="text-xs text-muted">
                    <strong>Why you are seeing this:</strong>{' '}
                    {activeFinding.why_attention_needed}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {Object.entries(activeFinding.metrics).map(([key, val]) => (
                  <div
                    key={key}
                    className="rounded-xl border border-border bg-surface p-3 text-xs"
                  >
                    <p className="capitalize text-muted">{key.replaceAll('_', ' ')}</p>
                    <p className="mt-1 text-lg font-semibold text-foreground tabular-nums">
                      {val === null ? 'Unknown' : val}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {stage === 'validate' && (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                    Stage 2 · Validate
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-foreground">
                    What does the available evidence actually support?
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    <strong>Why this matters:</strong> Separates verified facts from possible friction and unknown demand so leadership never acts on unverified assumptions.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <ActionLink to={buildModuleContextLink('/listening', ctxParams)} variant="button">
                    Review Student Feedback
                  </ActionLink>
                  <ActionLink to={buildModuleContextLink('/demand', ctxParams)} variant="button">
                    Explore Overlooked Demand
                  </ActionLink>
                </div>
              </div>

              <p className="rounded-lg border border-border bg-background/40 px-3.5 py-2 text-xs text-muted">
                <strong>Invisible Demand:</strong> Support needs that may not be fully represented in formal referrals.
              </p>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
                <div className="rounded-xl border border-border bg-background/50 p-4 space-y-1.5">
                  <EvidenceStatus status="observed" confidence="high" />
                  <p className="pt-1 font-semibold text-foreground">Observed operational records</p>
                  <p className="text-muted">
                    {data.demand_summary.visible_referrals_previous} →{' '}
                    {data.demand_summary.visible_referrals_current} referrals in {activeDept};{' '}
                    {formatMetricValue(data.primary_metrics.weekly_appointment_capacity.value, ' slots/wk')};{' '}
                    {formatMetricValue(data.primary_metrics.typical_first_appointment_wait.value, '-day')} median wait.
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-background/50 p-4 space-y-1.5">
                  <EvidenceStatus status="possible" confidence="moderate" />
                  <p className="pt-1 font-semibold text-foreground">
                    Possible friction &amp; separate voluntary signals
                  </p>
                  <p className="text-muted">
                    {data.demand_summary.abandoned_booking_attempts} abandoned attempts (possible access friction, not confirmed unmet demand) and{' '}
                    {data.demand_summary.anonymous_reports} anonymous submissions (not unique students; never summed).
                  </p>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-1.5">
                  <EvidenceStatus status="estimated" confidence="low" />
                  <p className="pt-1 font-semibold text-foreground">Conflicts &amp; sample limitations</p>
                  <p className="text-muted">
                    E001/E003 deduplicated by source key; E004 (190) conflict flagged rather than averaged; D009 survey has 5% response rate (10/200).
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-background/50 p-4 space-y-1.5">
                  <EvidenceStatus status="unknown" />
                  <p className="pt-1 font-semibold text-foreground">What remains Unknown</p>
                  <p className="text-muted">
                    Silent unobserved student need stays Unknown (null). Full TSC, UDR, and UDM validation awaits Member 2 Module 03 integration.
                  </p>
                </div>
              </div>

              {!data.module_availability.demand_module && (
                <InsufficientEvidenceState
                  compact
                  title="Detailed student demand validation pending Module 02 & 03"
                  description="Showing shared evidence summaries validated in Command Center. Full evidence details remain accessible in View Supporting Evidence."
                />
              )}
            </Card>
          )}

          {stage === 'understand' && (
            <div className="space-y-4">
              <Card className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                  Stage 3 · Understand
                </p>
                <h2 className="text-xl font-semibold text-foreground">
                  Why is this problem occurring across departments?
                </h2>
                <p className="text-xs text-muted">
                  <strong>Why this matters:</strong> Identifies where administrative processes and coordination delays absorb staff time that could support students.
                </p>
                <p className="rounded-lg border border-border bg-background/40 px-3.5 py-2 text-xs text-muted">
                  <strong>Human Effort:</strong> Staff time consumed by administrative processes and service coordination (an operational metric, never a student clinical score).
                </p>
              </Card>

              <LensInvestigationPanel
                data={data}
                lens="fragmentation"
                selectedDepartmentId={departmentId}
                onSelectDepartment={onSelectDepartment}
              />

              <HumanEffortOverview data={data} />
            </div>
          )}

          {stage === 'simulate' && (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                    Stage 4 · Simulate
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-foreground">
                    What are the capacity consequences of different decisions?
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    <strong>Why this matters:</strong> Encouraging more students to book without checking appointment capacity can lengthen waiting lists.
                  </p>
                </div>
                <ActionLink to={buildModuleContextLink('/simulator', ctxParams)} variant="button">
                  Open Solution Simulator
                </ActionLink>
              </div>

              <p className="rounded-lg border border-border bg-background/40 px-3.5 py-2 text-xs text-muted">
                <strong>Projected outcome:</strong> An estimated result of a proposed intervention based on stated assumptions, not a measured improvement.
              </p>

              {linkedSimulations.length > 0 ? (
                <div className="space-y-2">
                  {linkedSimulations.map((sim, i) => (
                    <div
                      key={sim.simulation_id || i}
                      className="rounded-xl border border-border bg-background/50 p-4 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold text-foreground">
                          {sim.simulation_id} · {sim.strategy}
                        </span>
                        <StatusIndicator
                          label={sim.feasible ? 'Feasible (Projected)' : 'Constrained'}
                          tone={sim.feasible ? 'success' : 'warning'}
                        />
                      </div>
                      <p className="mt-1 text-muted">
                        Projected weekly capacity: {sim.projected_weekly_capacity} slots · Projected wait proxy:{' '}
                        {sim.projected_wait_days} days
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  <InsufficientEvidenceState
                    compact
                    title="Interactive capacity comparison pending Module 05 (Member 3)"
                    description={`Command Center does not calculate a separate simulator. Open Compare Solutions with ${activeFindingId} (${activeDept}: ${formatMetricValue(data.primary_metrics.weekly_appointment_capacity.value, ' slots/wk')}, ${formatMetricValue(data.primary_metrics.active_waiting_list.value)} active queue) once integrated to compare:`}
                  />
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
                    <div className="rounded-lg border border-border p-3">
                      <strong className="text-foreground">1. Continue existing operations</strong>
                      <p className="mt-0.5 text-muted">Baseline trajectory without capacity or process change.</p>
                    </div>
                    <div className="rounded-lg border border-border p-3">
                      <strong className="text-foreground">2. Recover overlooked demand alone</strong>
                      <p className="mt-0.5 text-muted">Tests whether adding demand without extra slots worsens backlog.</p>
                    </div>
                    <div className="rounded-lg border border-border p-3">
                      <strong className="text-foreground">3. Improve capacity without recovery</strong>
                      <p className="mt-0.5 text-muted">Evaluates admin-hour or staffing additions on current queue.</p>
                    </div>
                    <div className="rounded-lg border border-border p-3">
                      <strong className="text-foreground">4. Capacity + responsible demand recovery</strong>
                      <p className="mt-0.5 text-muted">Balances extra appointment slots with phased unmet-demand intake.</p>
                    </div>
                  </div>
                </div>
              )}
            </Card>
          )}

          {stage === 'approve' && (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                    Stage 5 · Approve
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-foreground">
                    Should leadership convert this into an accountable institutional action?
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    <strong>Why this matters:</strong> Ensures every operational or staffing change has explicit human authorization and an accountable department owner.
                  </p>
                </div>
                <ActionLink to={buildModuleContextLink('/ticketing', ctxParams)} variant="button">
                  Review Pending Decisions &amp; Tasks
                </ActionLink>
              </div>

              <p className="rounded-lg border border-border bg-background/40 px-3.5 py-2 text-xs text-muted">
                <strong>Reverse Ticketing:</strong> Turning an institutional finding into an accountable improvement task after human approval.
              </p>

              <div className="flex items-start gap-2.5 rounded-xl border border-border bg-background/60 p-3.5 text-xs text-muted">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <p>
                  <strong>Human approval guardrail:</strong> Viewing this stage never auto-approves an intervention or creates an institutional ticket. Explicit Director approval occurs in Institutional Actions after a feasible simulation is saved.
                </p>
              </div>

              {linkedTasks.length > 0 ? (
                <div className="space-y-2 text-xs">
                  {linkedTasks.map((task) => (
                    <div
                      key={task.task_id}
                      className="rounded-xl border border-border p-4 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-foreground">
                          {task.task_id} · {task.title}
                        </span>
                        <StatusIndicator
                          label={task.status}
                          tone={task.status === 'completed' ? 'success' : 'warning'}
                        />
                      </div>
                      <p className="text-muted">
                        Responsible department: {task.department_id} · Due: {task.due_date}
                        {task.outcome_review_date ? ` · Review: ${task.outcome_review_date}` : ''}
                      </p>
                      <p className="text-muted">
                        Integration mode: <strong>{task.integration_mode || 'mock'}</strong>
                        {task.external_ticket_id
                          ? ` · External ServiceNow ID: ${task.external_ticket_id}`
                          : ' (Mock ServiceNow adapter)'}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <InsufficientEvidenceState
                  compact
                  title="Awaiting persisted simulation & human approval (Module 06)"
                  description={`No institutional action ticket is linked to ${activeFindingId} yet. Once Member 3 saves a simulation and leadership approves it in Institutional Actions, the assigned department, deadline, and mock/live ServiceNow ticket ID appear here.`}
                />
              )}
            </Card>
          )}

          {stage === 'verify' && (
            <div className="space-y-4">
              <Card className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                    Stage 6 · Verify
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-foreground">
                    Did the implemented action improve student access?
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    <strong>Why this matters:</strong> Completing an administrative task does not guarantee waiting times fell. Comparable before-and-after records verify real impact.
                  </p>
                </div>
                <ActionLink to={buildModuleContextLink('/recovery', ctxParams)} variant="button">
                  See What Has Improved
                </ActionLink>
              </Card>

              <OutcomeOverviewPanel data={data} />
            </div>
          )}
        </div>
      )}

      {/* Stage Footer Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <div>
          {prevStage ? (
            <Button variant="secondary" onClick={() => onSelectStage(prevStage.id)}>
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to {prevStage.label}
            </Button>
          ) : (
            <Button variant="secondary" onClick={onExit}>
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Return to Today&apos;s Overview
            </Button>
          )}
        </div>

        <div>
          {nextStage ? (
            <Button onClick={() => onSelectStage(nextStage.id)}>
              {currentStageMeta.nextActionLabel}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          ) : (
            <Button onClick={onExit}>{currentStageMeta.nextActionLabel}</Button>
          )}
        </div>
      </div>
    </div>
  )
}
