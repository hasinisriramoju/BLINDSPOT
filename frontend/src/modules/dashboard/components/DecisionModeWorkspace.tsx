import { useEffect, useState } from 'react'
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
import api from '@/services/api'
import {
  fetchRecoveryOutcomes,
  fetchSimulations,
  fetchTasks,
  type InstitutionalTaskItem,
  type RecoveryOutcomeItem,
  type SimulationCandidate,
} from '@/services/workflowApi'
import { useDecisionContext } from '@/hooks/useDecisionContext'
import type { DashboardResponse, Finding } from '@/types'
import type { DecisionStage } from '@/modules/dashboard/hooks/useDashboardData'
import { buildModuleContextLink } from '@/modules/dashboard/utils/contextLinks'
import { formatMetricValue, formatProblemLabel } from '@/modules/dashboard/utils/formatters'
import { LensInvestigationPanel } from '@/modules/dashboard/components/LensInvestigationPanel'
import { HumanEffortOverview } from '@/modules/dashboard/components/HumanEffortOverview'
import { OutcomeOverviewPanel } from '@/modules/dashboard/components/OutcomeOverviewPanel'

interface DecisionAccessMetrics {
  department_id: string
  booking_attempts: number
  abandoned: number
  coverage: {
    cohort_reporting_need: number
    requested_support: number
    received_support: number
    reported_unmet_need: number
    tsc_pct: number | null
    udr_pct: number | null
    udm_pct: number | null
  } | null
}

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

interface StageMeta {
  id: DecisionStage
  label: string
  nextActionLabel: string
}

const PHASE_GROUPS: {
  phaseTitle: string
  stages: StageMeta[]
}[] = [
  {
    phaseTitle: 'What is happening?',
    stages: [
      {
        id: 'discover',
        label: '1. Discover',
        nextActionLabel: 'Examine supporting evidence',
      },
      {
        id: 'validate',
        label: '2. Validate',
        nextActionLabel: 'Understand the causes',
      },
    ],
  },
  {
    phaseTitle: 'Why is this happening?',
    stages: [
      {
        id: 'understand',
        label: '3. Understand',
        nextActionLabel: 'Compare possible interventions',
      },
    ],
  },
  {
    phaseTitle: 'What can we do about it?',
    stages: [
      {
        id: 'simulate',
        label: '4. Simulate',
        nextActionLabel: 'Review proposed action',
      },
      {
        id: 'approve',
        label: '5. Approve',
        nextActionLabel: 'Evaluate the outcome',
      },
      {
        id: 'verify',
        label: '6. Verify',
        nextActionLabel: 'Return to Today',
      },
    ],
  },
]

const ALL_STAGES: StageMeta[] = PHASE_GROUPS.flatMap((group) => group.stages)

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
  const { context, updateDecisionContext } = useDecisionContext()
  const activeFinding = finding ?? data.priority_findings[0] ?? null
  const activeFindingId = activeFinding?.id ?? ''
  const activeDept = activeFinding?.affected_department_ids[0] ?? departmentId

  const [liveSimulations, setLiveSimulations] = useState<SimulationCandidate[]>([])
  const [liveTasks, setLiveTasks] = useState<InstitutionalTaskItem[]>([])
  const [liveOutcomes, setLiveOutcomes] = useState<RecoveryOutcomeItem[]>([])
  const [accessMetrics, setAccessMetrics] = useState<DecisionAccessMetrics | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.allSettled([
      fetchSimulations(activeDept, false),
      fetchTasks({ department_id: activeDept, include_fixtures: false }),
      fetchRecoveryOutcomes({ department_id: activeDept, include_fixtures: false }),
      api.get<DecisionAccessMetrics>('/demand/access-metrics', {
        params: { department_id: activeDept },
      }),
    ]).then(([simsRes, tasksRes, outcomesRes, metricsRes]) => {
      if (cancelled) return
      let anyFailure = false
      if (simsRes.status === 'fulfilled') setLiveSimulations(simsRes.value)
      else anyFailure = true
      if (tasksRes.status === 'fulfilled') setLiveTasks(tasksRes.value)
      else anyFailure = true
      if (outcomesRes.status === 'fulfilled') setLiveOutcomes(outcomesRes.value)
      else anyFailure = true
      if (metricsRes.status === 'fulfilled') setAccessMetrics(metricsRes.value.data)
      else anyFailure = true
      setSyncError(
        anyFailure
          ? 'Some module workflow endpoints could not be refreshed; displaying available state.'
          : null
      )
    })
    return () => {
      cancelled = true
    }
  }, [activeDept])

  const linkedSimulations = liveSimulations.filter(
    (s) => s.finding_id === activeFindingId && s.department_id === activeDept
  )
  const linkedTasks = liveTasks.filter(
    (t) => t.finding_id === activeFindingId && t.department_id === activeDept
  )
  const linkedOutcomes = liveOutcomes.filter(
    (o) => o.finding_id === activeFindingId && o.department_id === activeDept
  )

  const selectedSim =
    linkedSimulations.find((s) => s.simulation_id === context.simulation_id) ??
    linkedSimulations.find((s) => s.operationally_verified && s.feasible) ??
    linkedSimulations[0] ??
    null
  const selectedTask =
    linkedTasks.find((t) => t.task_id === context.task_id) ??
    linkedTasks[0] ??
    null
  const selectedOutcome =
    linkedOutcomes.find((o) => o.outcome_id === context.outcome_id) ??
    linkedOutcomes[0] ??
    null

  useEffect(() => {
    if (!activeFindingId) return
    const nextSim = selectedSim?.simulation_id ?? null
    const nextTask = selectedTask?.task_id ?? null
    const nextInv = selectedTask?.intervention_id ?? selectedOutcome?.intervention_id ?? null
    const nextOut = selectedOutcome?.outcome_id ?? null
    if (
      (nextSim && !context.simulation_id) ||
      (nextTask && !context.task_id) ||
      (nextInv && !context.intervention_id) ||
      (nextOut && !context.outcome_id)
    ) {
      updateDecisionContext({
        simulation_id: context.simulation_id ?? nextSim,
        strategy: context.strategy ?? selectedSim?.strategy ?? null,
        scenario: context.scenario ?? selectedSim?.scenario ?? null,
        task_id: context.task_id ?? nextTask,
        intervention_id: context.intervention_id ?? nextInv,
        outcome_id: context.outcome_id ?? nextOut,
      })
    }
  }, [
    activeFindingId,
    selectedSim,
    selectedTask,
    selectedOutcome,
    context.simulation_id,
    context.task_id,
    context.intervention_id,
    context.outcome_id,
    context.strategy,
    context.scenario,
    updateDecisionContext,
  ])

  const deptSummary = data.department_summaries.find(
    (d) => d.department_id === activeDept
  )
  const verifiedFeasibleSim = linkedSimulations.some(
    (s) => Boolean(s.operationally_verified) && Boolean(s.feasible)
  )
  const stageCompletion: Record<DecisionStage, boolean> = {
    discover: Boolean(activeFinding),
    validate: Boolean(activeFinding && activeFinding.evidence_ids.length > 0 && accessMetrics),
    understand: Boolean(deptSummary && deptSummary.weekly_capacity !== null),
    simulate: verifiedFeasibleSim,
    approve: linkedTasks.length > 0,
    verify: linkedOutcomes.some((o) => o.verification_status === 'improved'),
  }

  const ctxParams = {
    finding_id: activeFindingId || null,
    department_id: activeDept,
    evidence_ids: activeFinding?.evidence_ids.join(',') ?? null,
    strategy: selectedSim?.strategy ?? context.strategy ?? null,
    scenario: selectedSim?.scenario ?? context.scenario ?? null,
    simulation_id: selectedSim?.simulation_id ?? context.simulation_id ?? null,
    intervention_id:
      selectedTask?.intervention_id ??
      selectedOutcome?.intervention_id ??
      context.intervention_id ??
      null,
    task_id: selectedTask?.task_id ?? context.task_id ?? null,
    outcome_id: selectedOutcome?.outcome_id ?? context.outcome_id ?? null,
    start_date: data.reporting_period.start_date,
    end_date: data.reporting_period.end_date,
  }

  const stageIndex = ALL_STAGES.findIndex((s) => s.id === stage)
  const currentStageMeta = ALL_STAGES[stageIndex] ?? ALL_STAGES[0]
  const prevStage = stageIndex > 0 ? ALL_STAGES[stageIndex - 1] : null
  const nextStage =
    stageIndex < ALL_STAGES.length - 1 ? ALL_STAGES[stageIndex + 1] : null

  return (
    <div className="space-y-5">
      {/* Decision Mode Top Bar */}
      <Card className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="secondary" onClick={onExit}>
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Today
            </Button>

            {data.priority_findings.length > 0 && (
              <label className="inline-flex items-center gap-1.5 text-xs text-muted">
                <span>Issue:</span>
                <select
                  aria-label="Switch issue in guided investigation"
                  value={activeFindingId}
                  onChange={(e) => onSelectFinding(e.target.value)}
                  className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground"
                >
                  {data.priority_findings.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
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

        {/* 3 Understandable Phases grouping the 6 functional stages */}
        <nav aria-label="Guided investigation phases">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            {PHASE_GROUPS.map((group) => (
              <div
                key={group.phaseTitle}
                className="rounded-xl border border-border bg-background/40 p-2.5"
              >
                <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
                  {group.phaseTitle}
                </p>
                <div
                  className={`grid gap-1.5 ${
                    group.stages.length === 1
                      ? 'grid-cols-1'
                      : group.stages.length === 2
                      ? 'grid-cols-2'
                      : 'grid-cols-3'
                  }`}
                >
                  {group.stages.map((item) => {
                    const isCurrent = item.id === stage
                    const isComplete = stageCompletion[item.id]
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-current={isCurrent ? 'step' : undefined}
                        onClick={() => onSelectStage(item.id)}
                        className={`flex items-center justify-between gap-1 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors duration-150 motion-reduce:transition-none ${
                          isCurrent
                            ? 'border-accent bg-accent text-white'
                            : isComplete
                            ? 'border-accent/40 bg-surface text-foreground hover:bg-accent/5'
                            : 'border-border bg-surface text-muted hover:text-foreground'
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        {isComplete && (
                          <CheckCircle2
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isCurrent ? 'text-white' : 'text-accent'
                            }`}
                            aria-label="Verified by live backend state"
                          />
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </nav>
      </Card>

      {syncError && (
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {syncError}
        </p>
      )}

      {/* Active Stage Content */}
      {!activeFinding ? (
        <InsufficientEvidenceState
          title={`No validated decision-journey finding for ${departmentId}`}
          description={`Department ${departmentId} does not have demand-intelligence or intervention-option records in this dataset. Counselling Services (D001) is the fully supported demonstration journey.`}
        />
      ) : (
        <div className="transition-opacity duration-200 motion-reduce:transition-none">
          {stage === 'discover' && (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                    What is happening? · Discover
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-foreground">
                    What is the institutional problem and why does it matter?
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    <strong>Why this matters:</strong> Confirm the scope and urgency of the bottleneck before reviewing records or committing staff time.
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
                  {activeFinding.title}
                </p>
                <p className="text-sm leading-relaxed text-muted">
                  {activeFinding.description}
                </p>
                <p className="text-xs text-foreground">
                  <strong>Institutional concern:</strong>{' '}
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
                    What is happening? · Validate
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-foreground">
                    What does the available evidence actually support?
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    <strong>Why this matters:</strong> Separates verified records from possible access friction and unknown demand so decisions rest on solid ground.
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
                <strong>Overlooked demand:</strong> Student support needs that may not be fully represented in formal referrals.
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
                    Duplicate booking exports are excluded from totals; a conflicting manual summary (190 vs. 240) is flagged rather than averaged; International Student Support survey response rate is 5% (10 of 200).
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-background/50 p-4 space-y-1.5">
                  <EvidenceStatus status="unknown" />
                  <p className="pt-1 font-semibold text-foreground">
                    Cohort coverage rates &amp; what remains Unknown
                  </p>
                  {accessMetrics?.coverage ? (
                    <p className="text-muted">
                      Voluntary cohort (n={accessMetrics.coverage.cohort_reporting_need} reporting need):{' '}
                      <strong>TSC {accessMetrics.coverage.tsc_pct ?? 'N/A'}%</strong> ·{' '}
                      <strong>UDR {accessMetrics.coverage.udr_pct ?? 'N/A'}%</strong> ·{' '}
                      <strong>UDM {accessMetrics.coverage.udm_pct ?? 'N/A'}%</strong>. Not a university-wide rate; silent, unobserved need remains Unknown.
                    </p>
                  ) : (
                    <p className="text-muted">
                      Silent, unobserved student need remains Unknown. Cohort coverage percentages are N/A where survey subgroup counts are missing or suppressed (&lt; 10).
                    </p>
                  )}
                </div>
              </div>

              {!accessMetrics && (
                <InsufficientEvidenceState
                  compact
                  title="Detailed student demand analysis not yet loaded"
                  description="Showing verified summaries currently available in the Command Center. Full supporting records remain accessible in Explore Overlooked Demand."
                />
              )}
            </Card>
          )}

          {stage === 'understand' && (
            <div className="space-y-4">
              <Card className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                  Why is this happening? · Understand
                </p>
                <h2 className="text-xl font-semibold text-foreground">
                  Where are departmental processes slowing access down?
                </h2>
                <p className="text-xs text-muted">
                  <strong>Why this matters:</strong> Identifies where administrative tasks and coordination delays consume staff time that could support students.
                </p>
                <p className="rounded-lg border border-border bg-background/40 px-3.5 py-2 text-xs text-muted">
                  <strong>Staff workload &amp; friction:</strong> Time consumed by administrative processes and service coordination (an operational measure, never a student health score).
                </p>
              </Card>

              <LensInvestigationPanel
                data={data}
                lens="fragmentation"
                selectedDepartmentId={departmentId}
                onSelectDepartment={onSelectDepartment}
              />

              <HumanEffortOverview data={data} />

              <div className="flex justify-end">
                <ActionLink to={buildModuleContextLink('/human-effort', ctxParams)} variant="button">
                  Open Human Effort Intelligence ({activeDept})
                </ActionLink>
              </div>
            </div>
          )}

          {stage === 'simulate' && (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                    What can we do about it? · Simulate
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
                <strong>Projected outcome:</strong> An estimated result of a proposed change based on stated assumptions, not a measured improvement.
              </p>

              {linkedSimulations.length > 0 ? (
                <div className="space-y-2">
                  {linkedSimulations.map((sim, i) => (
                    <div
                      key={sim.simulation_id || i}
                      className="rounded-xl border border-border bg-background/50 p-4 text-xs space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-foreground">
                          {sim.simulation_id} · {sim.strategy.replaceAll('_', ' ')}
                          {sim.scenario ? ` (${sim.scenario.replaceAll('_', ' ')})` : ''}
                        </span>
                        <StatusIndicator
                          label={
                            sim.operationally_verified && sim.feasible
                              ? 'Verified & Feasible'
                              : sim.recovery_cost_unknown
                              ? 'Unknown recovery cost (not approvable)'
                              : sim.within_budget === false
                              ? 'Over budget (Infeasible)'
                              : 'Saved · Operational verification required'
                          }
                          tone={
                            sim.operationally_verified && sim.feasible
                              ? 'success'
                              : sim.within_budget === false || sim.recovery_cost_unknown
                              ? 'danger'
                              : 'warning'
                          }
                        />
                      </div>
                      <p className="text-muted">
                        Projected weekly capacity: {sim.projected_weekly_capacity} slots · Projected wait proxy:{' '}
                        {sim.projected_wait_days ?? 'Unknown'} days
                        {typeof sim.projected_backlog === 'number'
                          ? ` · Projected backlog: ${sim.projected_backlog}`
                          : ''}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  <InsufficientEvidenceState
                    compact
                    title={`No operationally verified simulation saved for ${activeFindingId}`}
                    description={`Open Solution Simulator for ${activeDept} (${formatMetricValue(data.primary_metrics.weekly_appointment_capacity.value, ' slots/wk')}, ${formatMetricValue(data.primary_metrics.active_waiting_list.value)} active queue) to compare four scenarios, save a candidate, and complete operational verification:`}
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
                    What can we do about it? · Approve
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
                <strong>Accountable action tracking:</strong> Turning an institutional finding into an assigned department task after leadership approval.
              </p>

              <div className="flex items-start gap-2.5 rounded-xl border border-border bg-background/60 p-3.5 text-xs text-muted">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <p>
                  <strong>Human approval guardrail:</strong> Viewing this stage never auto-approves an intervention or creates an institutional task. Explicit Director approval is required after a feasible option is saved.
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
                        Responsible: {task.assigned_owner || task.department_id} · Due: {task.due_date}
                        {task.approved_by ? ` · Approved by ${task.approved_by}` : ''}
                      </p>
                      <p className="text-muted">
                        Integration mode: <strong>{task.integration_mode || 'MOCK_SERVICENOW'}</strong>
                        {task.external_ticket_number
                          ? ` · External ServiceNow ID: ${task.external_ticket_number}`
                          : ' (Mock ServiceNow adapter)'}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <InsufficientEvidenceState
                  compact
                  title="Awaiting saved simulation & leadership approval"
                  description="No institutional task is linked to this issue yet. Once a capacity option is simulated and approved by leadership, the assigned department, deadline, and ticket status appear here."
                />
              )}
            </Card>
          )}

          {stage === 'verify' && (
            <div className="space-y-4">
              <Card className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                    What can we do about it? · Verify
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-foreground">
                    Did the implemented action improve student access?
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    <strong>Why this matters:</strong> Completing an administrative task does not guarantee waiting times fell. Comparable before-and-after records verify real impact.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <ActionLink to={buildModuleContextLink('/recovery', ctxParams)} variant="button">
                    See What Has Improved
                  </ActionLink>
                </div>
              </Card>

              {linkedOutcomes.length > 0 && (
                <Card className="space-y-2 text-xs">
                  <p className="font-semibold text-foreground">
                    Linked institutional outcome for {activeFindingId}
                  </p>
                  {linkedOutcomes.map((o) => (
                    <div
                      key={o.outcome_id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background/50 p-3"
                    >
                      <div>
                        <span className="font-mono font-semibold text-foreground">
                          {o.outcome_id} → Task {o.task_id} ({o.task_status})
                        </span>
                        <p className="mt-0.5 text-muted">
                          Baseline ({o.before_period}): {o.before_wait_days ?? 'Unknown'}d · Projected:{' '}
                          {o.projected_wait_days ?? 'Unknown'}d · Observed ({o.after_period}):{' '}
                          {o.after_wait_days !== null ? `${o.after_wait_days}d` : 'Pending measurement'}
                        </p>
                      </div>
                      <StatusIndicator
                        label={o.verification_status.replaceAll('_', ' ')}
                        tone={
                          o.verification_status === 'improved'
                            ? 'success'
                            : o.verification_status === 'worsened'
                            ? 'danger'
                            : 'warning'
                        }
                      />
                    </div>
                  ))}
                </Card>
              )}

              <OutcomeOverviewPanel data={data} />
            </div>
          )}
        </div>
      )}

      {/* Stage Footer Navigation (One dominant primary action) */}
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
              Back to Today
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
