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
        nextActionLabel: 'Return to Command Center',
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
  const { context, markStageReviewed, updateDecisionContext } = useDecisionContext()
  const activeFinding = finding ?? data.priority_findings[0] ?? null
  const activeFindingId = activeFinding?.id ?? ''
  const activeDept = activeFinding?.affected_department_ids[0] ?? departmentId

  const [liveSimulations, setLiveSimulations] = useState<SimulationCandidate[]>([])
  const [liveTasks, setLiveTasks] = useState<InstitutionalTaskItem[]>([])
  const [liveOutcomes, setLiveOutcomes] = useState<RecoveryOutcomeItem[]>([])
  const [accessMetrics, setAccessMetrics] = useState<DecisionAccessMetrics | null>(null)
  const [loadedDept, setLoadedDept] = useState<string | null>(null)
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
      setLoadedDept(activeDept)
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
  const workflowsLoaded = loadedDept === activeDept

  const linkedSimulations = liveSimulations.filter(
    (s) => s.finding_id === activeFindingId && s.department_id === activeDept
  )
  const linkedTasks = liveTasks.filter(
    (t) => t.finding_id === activeFindingId && t.department_id === activeDept
  )
  const linkedOutcomes = liveOutcomes.filter(
    (o) => o.finding_id === activeFindingId && o.department_id === activeDept
  )

  const selectedSim = context.simulation_id
    ? linkedSimulations.find((s) => s.simulation_id === context.simulation_id) ?? null
    : null
  const selectedTask = context.task_id
    ? linkedTasks.find((t) => t.task_id === context.task_id) ?? null
    : selectedSim
    ? linkedTasks.find((t) => t.simulation_id === selectedSim.simulation_id) ?? null
    : null
  const selectedOutcome = context.outcome_id
    ? linkedOutcomes.find((o) => o.outcome_id === context.outcome_id) ?? null
    : selectedTask
    ? linkedOutcomes.find((o) => o.task_id === selectedTask.task_id) ?? null
    : null

  // Validate restored downstream identifiers against current finding & department; clear stale IDs
  useEffect(() => {
    if (!workflowsLoaded || !activeFindingId || syncError) return
    const invalidSim = Boolean(
      context.simulation_id &&
        !linkedSimulations.some((s) => s.simulation_id === context.simulation_id)
    )
    const invalidTask = Boolean(
      context.task_id &&
        !linkedTasks.some((t) => t.task_id === context.task_id)
    )
    const invalidOutcome = Boolean(
      context.outcome_id &&
        !linkedOutcomes.some((o) => o.outcome_id === context.outcome_id)
    )

    if (invalidSim || invalidTask || invalidOutcome) {
      updateDecisionContext({
        simulation_id: invalidSim ? null : context.simulation_id,
        strategy: invalidSim ? null : context.strategy,
        scenario: invalidSim ? null : context.scenario,
        task_id: invalidTask || invalidSim ? null : context.task_id,
        intervention_id:
          invalidTask || invalidSim ? null : context.intervention_id,
        outcome_id: invalidOutcome || invalidSim ? null : context.outcome_id,
      })
    }
  }, [
    workflowsLoaded,
    syncError,
    activeFindingId,
    linkedSimulations,
    linkedTasks,
    linkedOutcomes,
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
  const verifiedFeasibleSim = Boolean(
    selectedSim && selectedSim.operationally_verified && selectedSim.feasible
  )
  const stageCompletion: Record<DecisionStage, boolean> = {
    discover: Boolean(activeFinding && context.reviewed_stages?.discover),
    validate: Boolean(
      activeFinding && accessMetrics && context.reviewed_stages?.validate
    ),
    understand: Boolean(deptSummary && context.reviewed_stages?.understand),
    simulate: verifiedFeasibleSim,
    approve: Boolean(selectedTask),
    verify: Boolean(
      selectedOutcome && selectedOutcome.verification_status === 'improved'
    ),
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
              Back to Command Center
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
                onClick={() => {
                  markStageReviewed('discover')
                  if (stage === 'validate') markStageReviewed('validate')
                  onInspectEvidence(activeFinding.id)
                }}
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
                    What is the core institutional bottleneck?
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  <EvidenceStatus
                    status={activeFinding.evidence_status}
                    confidence={activeFinding.confidence}
                  />
                  <PriorityIndicator priority={activeFinding.priority} />
                </div>
              </div>

              <div className="rounded-xl border border-border bg-background/50 p-4 space-y-1.5">
                <p className="text-base font-semibold text-foreground">
                  {activeFinding.title}
                </p>
                <p className="text-sm text-muted">
                  {activeFinding.description}
                </p>
                <p className="text-xs text-muted">
                  <strong className="text-foreground">Scope:</strong>{' '}
                  {activeFinding.affected_department_ids.join(', ')} only ·{' '}
                  <strong className="text-foreground">Concern:</strong>{' '}
                  {formatProblemLabel(activeFinding.problem_type)}
                </p>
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

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs">
                <span className="text-muted">
                  Confirm scope before validating evidence.
                </span>
                <Button
                  variant="secondary"
                  onClick={() => markStageReviewed('discover')}
                  disabled={Boolean(context.reviewed_stages?.discover)}
                >
                  {context.reviewed_stages?.discover
                    ? 'Issue scope confirmed'
                    : 'Confirm issue scope reviewed'}
                </Button>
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
                    What does the available evidence support?
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  <ActionLink
                    to={buildModuleContextLink('/listening', ctxParams)}
                    onClick={() => markStageReviewed('validate')}
                  >
                    Anonymous Listening
                  </ActionLink>
                  <ActionLink
                    to={buildModuleContextLink('/demand', ctxParams)}
                    variant="button"
                    onClick={() => markStageReviewed('validate')}
                  >
                    Understand hidden demand
                  </ActionLink>
                </div>
              </div>

              <p className="text-xs text-muted">
                <strong>Unit safeguard:</strong> Operational attempts and anonymous reports are distinct signals—never treat counts as unique students.
              </p>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
                <div className="rounded-xl border border-border bg-background/50 p-3.5 space-y-1">
                  <EvidenceStatus status="observed" confidence="high" />
                  <p className="pt-1 font-semibold text-foreground">Observed operational records ({activeDept})</p>
                  <p className="text-muted tabular-nums">
                    {data.demand_summary.visible_referrals_previous} →{' '}
                    {data.demand_summary.visible_referrals_current} referrals ·{' '}
                    {formatMetricValue(data.primary_metrics.weekly_appointment_capacity.value, ' slots/wk')} ·{' '}
                    {formatMetricValue(data.primary_metrics.typical_first_appointment_wait.value, '-day')} wait.
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-background/50 p-3.5 space-y-1">
                  <EvidenceStatus status="possible" confidence="moderate" />
                  <p className="pt-1 font-semibold text-foreground">
                    Possible friction &amp; voluntary reports
                  </p>
                  <p className="text-muted tabular-nums">
                    {data.demand_summary.abandoned_booking_attempts} abandoned attempts (not confirmed need) ·{' '}
                    {data.demand_summary.anonymous_reports} reports (unlinked).
                  </p>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-1">
                  <EvidenceStatus status="estimated" confidence="low" />
                  <p className="pt-1 font-semibold text-foreground">Data conflicts &amp; low-sample flags</p>
                  <p className="text-muted">
                    Duplicates excluded; 190 vs. 240 conflict flagged (not averaged); ISS survey response 5% (10/200).
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-background/50 p-3.5 space-y-1">
                  <EvidenceStatus status="unknown" />
                  <p className="pt-1 font-semibold text-foreground">
                    Unobserved demand
                  </p>
                  <p className="text-muted">
                    <strong>Unknown.</strong> Silent need is never estimated or treated as zero.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-surface p-3.5 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                      Self-reported voluntary survey
                    </span>
                    <span className="font-semibold text-foreground">
                      Survey Cohort (n={accessMetrics?.coverage?.cohort_reporting_need ?? 'N/A'})
                    </span>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => markStageReviewed('validate')}
                    disabled={Boolean(context.reviewed_stages?.validate)}
                  >
                    {context.reviewed_stages?.validate
                      ? 'Evidence limits confirmed'
                      : 'Confirm evidence limits reviewed'}
                  </Button>
                </div>
                {accessMetrics?.coverage ? (
                  <p className="text-muted tabular-nums">
                    <strong>{accessMetrics.coverage.tsc_pct ?? 'N/A'}%</strong> received support (TSC) ·{' '}
                    <strong>{accessMetrics.coverage.udr_pct ?? 'N/A'}%</strong> unreported (UDR) ·{' '}
                    <strong>{accessMetrics.coverage.udm_pct ?? 'N/A'}%</strong> unmet need (UDM). Respondents only.
                  </p>
                ) : (
                  <p className="text-muted">
                    Survey cohort coverage metrics unavailable or suppressed (&lt; 10 safeguard).
                  </p>
                )}
              </div>

              {!accessMetrics && (
                <InsufficientEvidenceState
                  compact
                  title="Detailed student demand analysis not yet loaded"
                  description="Showing verified summaries currently available in the Command Center. Full supporting records remain accessible in Hidden Student Needs."
                />
              )}
            </Card>
          )}

          {stage === 'understand' && (
            <div className="space-y-4">
              <Card className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                    Why is this happening? · Understand
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-foreground">
                    Where is staff time consumed?
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Operational workload analysis (never a clinical or student risk metric).
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => markStageReviewed('understand')}
                    disabled={Boolean(context.reviewed_stages?.understand)}
                  >
                    {context.reviewed_stages?.understand
                      ? 'Causes confirmed'
                      : 'Confirm causes reviewed'}
                  </Button>
                  <ActionLink
                    to={buildModuleContextLink('/human-effort', ctxParams)}
                    variant="button"
                    onClick={() => markStageReviewed('understand')}
                  >
                    Investigate staff workload ({activeDept})
                  </ActionLink>
                </div>
              </Card>

              <HumanEffortOverview data={data} hideLink />

              <details className="rounded-xl border border-border bg-surface p-4">
                <summary className="cursor-pointer text-xs font-semibold text-foreground">
                  Compare all 12 university departments &amp; cross-department limits
                </summary>
                <div className="mt-4">
                  <LensInvestigationPanel
                    data={data}
                    lens="fragmentation"
                    selectedDepartmentId={departmentId}
                    findingId={activeFindingId}
                    hideModuleLink
                    onSelectDepartment={(dept) => {
                      markStageReviewed('understand')
                      onSelectDepartment(dept)
                    }}
                  />
                </div>
              </details>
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
                    Compare capacity options before acting
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Conditional projections based on stated assumptions — not measured improvements.
                  </p>
                </div>
                <ActionLink to={buildModuleContextLink('/simulator', ctxParams)} variant="button">
                  Test a solution
                </ActionLink>
              </div>

              {selectedSim ? (
                <div className="rounded-xl border border-accent/40 bg-accent/5 p-4 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-accent">
                        Selected for this decision journey
                      </span>
                      <p className="mt-0.5 text-sm font-semibold capitalize text-foreground">
                        {selectedSim.strategy.replaceAll('_', ' ')}
                        {selectedSim.scenario ? ` · ${selectedSim.scenario.replaceAll('_', ' ')}` : ''}
                      </p>
                      <p className="font-mono text-[11px] text-muted">
                        Ref: {selectedSim.simulation_id}
                      </p>
                    </div>
                    <StatusIndicator
                      label={
                        selectedSim.operationally_verified && selectedSim.feasible
                          ? 'Verified & Ready to Approve'
                          : selectedSim.recovery_cost_unknown
                          ? 'Unknown recovery cost (not approvable)'
                          : selectedSim.within_budget === false
                          ? 'Over budget (Infeasible)'
                          : 'Saved · Operational review required'
                      }
                      tone={
                        selectedSim.operationally_verified && selectedSim.feasible
                          ? 'success'
                          : selectedSim.within_budget === false || selectedSim.recovery_cost_unknown
                          ? 'danger'
                          : 'warning'
                      }
                    />
                  </div>
                  <p className="text-muted">
                    Projected capacity: <strong>{selectedSim.projected_weekly_capacity} slots/wk</strong> · Projected wait proxy:{' '}
                    <strong>{selectedSim.projected_wait_days ?? 'Unknown'} days</strong>
                    {typeof selectedSim.projected_backlog === 'number'
                      ? ` · Projected backlog: ${selectedSim.projected_backlog}`
                      : ''}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <InsufficientEvidenceState
                    compact
                    title={`No simulation tested in this journey yet`}
                    description={`Open Test a Solution for ${activeDept} (${formatMetricValue(data.primary_metrics.weekly_appointment_capacity.value, ' slots/wk')}, ${formatMetricValue(data.primary_metrics.active_waiting_list.value)} queue) to save & verify an option.`}
                  />
                  {linkedSimulations.length > 0 && (
                    <details className="rounded-xl border border-border bg-surface p-3 text-xs">
                      <summary className="cursor-pointer font-medium text-foreground">
                        Saved scenarios for {activeFindingId} ({linkedSimulations.length})
                      </summary>
                      <div className="mt-2.5 space-y-2">
                        {linkedSimulations.map((sim, i) => (
                          <div
                            key={sim.simulation_id || i}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background/50 p-2.5"
                          >
                            <div>
                              <p className="font-semibold capitalize text-foreground">
                                {sim.strategy.replaceAll('_', ' ')}
                                {sim.scenario ? ` · ${sim.scenario.replaceAll('_', ' ')}` : ''}
                              </p>
                              <p className="font-mono text-[11px] text-muted">
                                {sim.simulation_id} · {sim.projected_weekly_capacity} slots/wk ·{' '}
                                {sim.operationally_verified && sim.feasible ? 'Verified' : 'Unverified / Blocked'}
                              </p>
                            </div>
                            <Button
                              variant="secondary"
                              onClick={() =>
                                updateDecisionContext({
                                  simulation_id: sim.simulation_id,
                                  strategy: sim.strategy,
                                  scenario: sim.scenario,
                                })
                              }
                            >
                              Use in journey
                            </Button>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
                    <div className="rounded-lg border border-border p-2.5">
                      <strong className="text-foreground">1. Baseline</strong>
                      <p className="mt-0.5 text-muted">Current trajectory</p>
                    </div>
                    <div className="rounded-lg border border-border p-2.5">
                      <strong className="text-foreground">2. Recover only</strong>
                      <p className="mt-0.5 text-muted">Adds queue risk</p>
                    </div>
                    <div className="rounded-lg border border-border p-2.5">
                      <strong className="text-foreground">3. Add capacity</strong>
                      <p className="mt-0.5 text-muted">Relieves wait</p>
                    </div>
                    <div className="rounded-lg border border-border p-2.5">
                      <strong className="text-foreground">4. Combined</strong>
                      <p className="mt-0.5 text-muted">Balanced recovery</p>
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
                    Authorize accountable institutional action
                  </h2>
                </div>
                <ActionLink to={buildModuleContextLink('/ticketing', ctxParams)} variant="button">
                  Review and approve intervention
                </ActionLink>
              </div>

              <div className="flex items-center gap-2.5 rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-xs text-muted">
                <ShieldCheck className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>
                  <strong className="text-foreground">Human approval required:</strong> Viewing this step never auto-creates institutional tickets.
                </span>
              </div>

              {selectedTask ? (
                <div className="space-y-2 text-xs">
                  <div className="rounded-xl border border-accent/40 bg-accent/5 p-4 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-foreground">
                        {selectedTask.task_id} · {selectedTask.title}
                      </span>
                      <StatusIndicator
                        label={selectedTask.status}
                        tone={selectedTask.status === 'completed' ? 'success' : 'warning'}
                      />
                    </div>
                    <p className="text-muted">
                      Responsible: {selectedTask.assigned_owner || selectedTask.department_id} · Due: {selectedTask.due_date}
                      {selectedTask.approved_by ? ` · Approved by ${selectedTask.approved_by}` : ''}
                    </p>
                    <p className="text-muted">
                      Integration mode: <strong>{selectedTask.integration_mode || 'MOCK_SERVICENOW'}</strong>
                      {selectedTask.external_ticket_number
                        ? ` · Ticket ID: ${selectedTask.external_ticket_number}`
                        : ' (Mock ServiceNow adapter)'}
                    </p>
                  </div>
                </div>
              ) : (
                  <InsufficientEvidenceState
                    compact
                    title="Awaiting verified simulation &amp; leadership sign-off"
                    description="Approve a verified simulation in Assign an Action to assign an owner and track delivery."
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
                    Did student access actually improve?
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Task completion alone never certifies recovery—comparable post-action metrics are required.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <ActionLink to={buildModuleContextLink('/recovery', ctxParams)} variant="button">
                    Track intervention results
                  </ActionLink>
                </div>
              </Card>

              {selectedOutcome && (
                <Card className="space-y-2 text-xs">
                  <p className="font-semibold text-foreground">
                    Linked institutional outcome for {activeFindingId}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background/50 p-3">
                    <div>
                      <span className="font-mono font-semibold text-foreground">
                        {selectedOutcome.outcome_id} → Task {selectedOutcome.task_id} ({selectedOutcome.task_status})
                      </span>
                      <p className="mt-0.5 text-muted">
                        Baseline ({selectedOutcome.before_period}): {selectedOutcome.before_wait_days ?? 'Unknown'}d · Projected:{' '}
                        {selectedOutcome.projected_wait_days ?? 'Unknown'}d · Observed ({selectedOutcome.after_period}):{' '}
                        {selectedOutcome.after_wait_days !== null ? `${selectedOutcome.after_wait_days}d` : 'Awaiting post-implementation measurements'}
                      </p>
                    </div>
                    <StatusIndicator
                      label={selectedOutcome.verification_status.replaceAll('_', ' ')}
                      tone={
                        selectedOutcome.verification_status === 'improved'
                          ? 'success'
                          : selectedOutcome.verification_status === 'worsened'
                          ? 'danger'
                          : selectedOutcome.verification_status === 'pending'
                          ? 'neutral'
                          : 'warning'
                      }
                    />
                  </div>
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
              Back to Command Center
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
