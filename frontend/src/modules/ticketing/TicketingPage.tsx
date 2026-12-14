import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Layers,
  ShieldCheck,
} from 'lucide-react'
import { DataModeLabel } from '@/components/ui/DataModeLabel'
import { PageHeader } from '@/components/ui/PageHeader'
import { useDecisionContext } from '@/hooks/useDecisionContext'
import {
  approveIntervention,
  type ApprovalResponse,
  fetchSimulations,
  fetchTasks,
  fetchWorkflowIntegrationStatus,
  type InstitutionalTaskItem,
  type SimulationCandidate,
  type TaskStatus,
  updateTaskStatus,
  type WorkflowIntegrationStatus,
} from '@/services/workflowApi'
import { getPersistedSimulation } from '@/modules/simulator/api'
import type { PersistedSimulation } from '@/modules/simulator/types'
import { extractApiError } from '@/services/api'

const STATUS_BADGES: Record<TaskStatus, string> = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  in_progress: 'bg-blue-50 text-blue-800 border-blue-200',
  completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
}

export default function TicketingPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { context, syncFromSearchParams, updateDecisionContext, buildContextLink } =
    useDecisionContext()

  const requestedSimId =
    searchParams.get('simulation_id') ?? context.simulation_id ?? null

  const [simulations, setSimulations] = useState<SimulationCandidate[]>([])
  const [tasks, setTasks] = useState<InstitutionalTaskItem[]>([])
  const [integrationStatus, setIntegrationStatus] =
    useState<WorkflowIntegrationStatus | null>(null)
  const [contextSimDetail, setContextSimDetail] =
    useState<PersistedSimulation | null>(null)

  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedSim, setSelectedSim] = useState<SimulationCandidate | null>(null)
  const [assignedOwner, setAssignedOwner] = useState(
    'Counselling Services Lead'
  )
  const [dueDate, setDueDate] = useState('2026-12-17')
  const [approvalNotes, setApprovalNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [approvedResult, setApprovedResult] = useState<ApprovalResponse | null>(
    null
  )

  useEffect(() => {
    syncFromSearchParams(searchParams)
  }, [searchParams, syncFromSearchParams])

  const refreshData = useCallback(async () => {
    setError(null)
    try {
      const [simList, taskList, snStatus] = await Promise.all([
        fetchSimulations(undefined, false),
        fetchTasks(),
        fetchWorkflowIntegrationStatus(),
      ])
      setSimulations(simList)
      setTasks(taskList)
      setIntegrationStatus(snStatus)
    } catch (err) {
      setError(extractApiError(err).detail)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([
      fetchSimulations(undefined, false),
      fetchTasks(),
      fetchWorkflowIntegrationStatus(),
    ])
      .then(([simList, taskList, snStatus]) => {
        if (!active) return
        setSimulations(simList)
        setTasks(taskList)
        setIntegrationStatus(snStatus)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(extractApiError(err).detail)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!requestedSimId) {
      return
    }
    let active = true
    getPersistedSimulation(requestedSimId)
      .then((detail) => {
        if (active) setContextSimDetail(detail)
      })
      .catch(() => {
        if (active) setContextSimDetail(null)
      })
    return () => {
      active = false
    }
  }, [requestedSimId])

  const activeContextSimDetail =
    requestedSimId && contextSimDetail?.simulation_id === requestedSimId
      ? contextSimDetail
      : null

  async function handleApprove() {
    if (
      !selectedSim ||
      !selectedSim.feasible ||
      !selectedSim.operationally_verified ||
      selectedSim.already_approved ||
      submitting
    ) {
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const created = await approveIntervention({
        simulation_id: selectedSim.simulation_id,
        due_date: dueDate,
        assigned_owner: assignedOwner.trim() || undefined,
        approval_notes: approvalNotes.trim() || undefined,
      })
      setApprovedResult(created)
      updateDecisionContext({
        finding_id: created.finding_id,
        department_id: created.department_id,
        simulation_id: created.simulation_id,
        intervention_id: created.intervention_id,
        task_id: created.task_id,
        outcome_id: created.outcome_id ?? null,
      })

      const next = new URLSearchParams(searchParams)
      next.set('finding_id', created.finding_id)
      next.set('department_id', created.department_id)
      next.set('simulation_id', created.simulation_id)
      next.set('intervention_id', created.intervention_id)
      next.set('task_id', created.task_id)
      if (created.outcome_id) next.set('outcome_id', created.outcome_id)
      setSearchParams(next, { replace: true })

      setSelectedSim(null)
      setApprovalNotes('')
      await refreshData()
    } catch (err) {
      setError(extractApiError(err).detail)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleStatusChange(taskId: string, nextStatus: TaskStatus) {
    try {
      const updated = await updateTaskStatus(taskId, nextStatus)
      setTasks((prev) =>
        prev.map((t) => (t.task_id === taskId ? { ...t, ...updated } : t))
      )
    } catch (err) {
      setError(extractApiError(err).detail)
    }
  }

  const pendingApprovals = simulations.filter((s) => !s.already_approved)
  const prioritizedApprovals = [...pendingApprovals].sort((a, b) => {
    if (a.simulation_id === requestedSimId) return -1
    if (b.simulation_id === requestedSimId) return 1
    const aReady = Boolean(a.feasible && a.operationally_verified && !a.is_fixture)
    const bReady = Boolean(b.feasible && b.operationally_verified && !b.is_fixture)
    if (aReady !== bReady) return aReady ? -1 : 1
    return 0
  })

  const readyToApproveSims = prioritizedApprovals.filter(
    (s) => Boolean(s.feasible) && Boolean(s.operationally_verified) && !s.is_fixture
  )
  const otherDraftOrBlockedSims = prioritizedApprovals.filter(
    (s) => !(Boolean(s.feasible) && Boolean(s.operationally_verified) && !s.is_fixture)
  )

  const filteredTasks =
    statusFilter === 'all'
      ? tasks
      : tasks.filter((t) => t.status === statusFilter)

  const matchedTaskForContextSim = requestedSimId
    ? tasks.find((t) => t.simulation_id === requestedSimId)
    : undefined

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Assign an Action"
        description="Approve operationally verified solutions and assign accountable institutional owners."
        badge={<DataModeLabel mode="synthetic" />}
        actions={
          <Link
            to={buildContextLink('/recovery')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 py-2 text-sm font-medium text-foreground hover:bg-background"
          >
            <span>Track intervention results</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        }
      />

      {integrationStatus && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-xs text-muted">
          <div className="flex flex-wrap items-center gap-2">
            <DataModeLabel mode="mock" />
            <span>
              <span className="font-mono font-medium text-foreground">
                {integrationStatus.integration_mode}
              </span>{' '}
              (fallback · server-side credentials only)
            </span>
          </div>
        </div>
      )}

      {requestedSimId &&
        activeContextSimDetail &&
        !(activeContextSimDetail.operationally_verified && activeContextSimDetail.feasible) &&
        !matchedTaskForContextSim && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900"
          >
            <div>
              <strong>Selected simulation {requestedSimId} is not cleared for approval.</strong>{' '}
              {activeContextSimDetail.is_fixture
                ? 'Demonstration fixtures cannot enter the live approval pipeline.'
                : activeContextSimDetail.within_budget === false
                ? 'This strategy exceeds the approved departmental budget.'
                : activeContextSimDetail.recovery_cost_unknown
                ? 'Demand-recovery costs are unknown/unbudgeted.'
                : 'Complete explicit operational verification in Test a Solution before approving.'}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled
                className="cursor-not-allowed rounded-md border border-amber-300 bg-amber-100 px-3 py-1.5 font-medium text-amber-800 opacity-75"
              >
                Approve Task (Blocked)
              </button>
              <Link
                to={buildContextLink('/simulator', {
                  finding_id: activeContextSimDetail.finding_id,
                  department_id: activeContextSimDetail.department_id,
                  simulation_id: activeContextSimDetail.simulation_id,
                })}
                className="rounded-md bg-amber-800 px-3 py-1.5 font-medium text-white hover:bg-amber-900"
              >
                Resolve in Test a Solution
              </Link>
            </div>
          </div>
        )}

      {approvedResult && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900"
        >
          <div>
            <strong>
              {approvedResult.duplicate_prevented
                ? `Existing institutional action preserved (${approvedResult.task_id})`
                : `Approved ${approvedResult.intervention_id} → Task ${approvedResult.task_id}`}
            </strong>{' '}
            · Ticket:{' '}
            <span className="font-mono font-semibold">
              {approvedResult.external_ticket_number}
            </span>{' '}
            ({approvedResult.integration_mode}) · Finding {approvedResult.finding_id} · Dept{' '}
            {approvedResult.department_id}
          </div>
          <Link
            to={buildContextLink('/recovery', {
              finding_id: approvedResult.finding_id,
              department_id: approvedResult.department_id,
              simulation_id: approvedResult.simulation_id,
              intervention_id: approvedResult.intervention_id,
              task_id: approvedResult.task_id,
              outcome_id: approvedResult.outcome_id ?? null,
            })}
            className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3.5 py-1.5 font-semibold text-white hover:bg-teal-800"
          >
            <span>Track intervention results</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-foreground">
            Verified Solutions Ready for Approval ({readyToApproveSims.length})
          </h2>
          <span className="text-xs text-muted">
            Human approval required before ticket creation
          </span>
        </div>

        {readyToApproveSims.length === 0 ? (
          <p className="rounded-lg border border-border bg-background/60 px-4 py-3 text-sm text-muted">
            No verified simulations waiting. Run and verify a solution in{' '}
            <Link
              to={buildContextLink('/simulator')}
              className="font-medium text-accent underline"
            >
              Test a Solution
            </Link>
            .
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {readyToApproveSims.map((sim) => {
              const isContextMatch = sim.simulation_id === requestedSimId
              return (
                <div
                  key={sim.simulation_id}
                  className={`flex flex-col justify-between rounded-xl border p-4 ${
                    isContextMatch
                      ? 'border-accent bg-accent/5 ring-1 ring-accent'
                      : 'border-border bg-background/40'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-md bg-green-50 px-2 py-0.5 text-xs font-medium text-success">
                        Verified
                      </span>
                      {isContextMatch && (
                        <span className="rounded bg-accent px-2 py-0.5 text-xs font-medium text-white">
                          Selected in Simulator
                        </span>
                      )}
                    </div>

                    <h3 className="mt-2.5 text-base font-semibold capitalize text-foreground">
                      {sim.strategy.replace(/_/g, ' ')}
                      {sim.scenario ? ` · ${sim.scenario.replace(/_/g, ' ')}` : ''}
                    </h3>

                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-border bg-surface p-2.5 text-xs">
                      <div>
                        <p className="text-muted">Capacity</p>
                        <p className="font-semibold text-foreground tabular-nums">
                          {sim.projected_weekly_capacity}/wk
                        </p>
                      </div>
                      <div>
                        <p className="text-muted">Wait proxy</p>
                        <p className="font-semibold text-foreground tabular-nums">
                          {sim.projected_wait_days ?? 'N/A'}d
                        </p>
                      </div>
                      <div>
                        <p className="text-muted">Department</p>
                        <p className="font-semibold text-foreground">
                          {sim.department_id} · <span className="capitalize">{sim.estimated_cost}</span>
                        </p>
                      </div>
                    </div>

                    <p className="mt-2 font-mono text-[11px] text-muted">
                      Finding {sim.finding_id} · Ref {sim.simulation_id}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-muted">
                      Requires department lead sign-off
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSim(sim)
                        setAssignedOwner(`${sim.department_id} Services Lead`)
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-accent/90"
                    >
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      <span>Review &amp; Approve Task</span>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {otherDraftOrBlockedSims.length > 0 && (
          <details
            open={readyToApproveSims.length === 0}
            className="rounded-xl border border-border bg-background/40 p-4"
          >
            <summary className="cursor-pointer text-xs font-semibold text-foreground">
              Unverified drafts &amp; blocked scenarios ({otherDraftOrBlockedSims.length})
            </summary>
            <p className="mt-1 text-xs text-muted">
              Draft scenarios need operational verification in Test a Solution; over-budget or uncosted scenarios remain blocked.
            </p>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {otherDraftOrBlockedSims.map((sim) => {
                const isBlocked =
                  Boolean(sim.operationally_verified) ||
                  sim.within_budget === false ||
                  Boolean(sim.recovery_cost_unknown)
                return (
                  <div
                    key={sim.simulation_id}
                    className={`flex flex-col justify-between rounded-xl border p-3.5 text-xs ${
                      isBlocked
                        ? 'border-red-200 bg-red-50/40'
                        : 'border-border bg-surface'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span
                          className={`rounded-md px-2 py-0.5 font-medium ${
                            isBlocked
                              ? 'bg-red-50 text-danger'
                              : 'bg-amber-50 text-warning'
                          }`}
                        >
                          {isBlocked ? 'Blocked / Infeasible' : 'Needs Operational Verification'}
                        </span>
                        <span className="font-mono text-[11px] text-muted">
                          {sim.simulation_id}
                        </span>
                      </div>
                      <p className="mt-2 font-semibold capitalize text-foreground">
                        {sim.strategy.replace(/_/g, ' ')}
                        {sim.scenario ? ` · ${sim.scenario.replace(/_/g, ' ')}` : ''}
                      </p>
                      <p className="mt-1 text-muted">
                        {sim.department_id} · {sim.finding_id} · {sim.projected_weekly_capacity} slots/wk ·{' '}
                        <span className="capitalize">{sim.estimated_cost}</span> cost
                      </p>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled
                        className="cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500"
                      >
                        Approve Task (Blocked)
                      </button>
                      {!sim.operationally_verified &&
                      sim.within_budget !== false &&
                      !sim.recovery_cost_unknown ? (
                        <Link
                          to={buildContextLink('/simulator', {
                            finding_id: sim.finding_id,
                            department_id: sim.department_id,
                            simulation_id: sim.simulation_id,
                          })}
                          className="rounded-lg border border-border bg-surface px-3 py-1.5 font-medium text-foreground hover:bg-background"
                        >
                          Verify in Test a Solution
                        </Link>
                      ) : (
                        <span className="font-medium text-danger">
                          {sim.within_budget === false
                            ? 'Over budget · Choose lower-cost strategy'
                            : sim.recovery_cost_unknown
                            ? 'Unknown cost · Use Increase capacity only'
                            : 'Infeasible · Cannot Approve'}
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </details>
        )}

        {prioritizedApprovals.length > 0 && prioritizedApprovals[0].assumptions?.length > 0 && (
          <details className="text-xs text-muted">
            <summary className="cursor-pointer font-medium text-foreground">
              View shared approval &amp; verification prerequisites ({prioritizedApprovals[0].assumptions.length})
            </summary>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {prioritizedApprovals[0].assumptions.map((a, idx) => (
                <li key={idx}>{a}</li>
              ))}
            </ul>
          </details>
        )}
      </section>

      {selectedSim && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900">
              Confirm Institutional Intervention Approval
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Approving links <strong>{selectedSim.finding_id}</strong> →{' '}
              <strong>{selectedSim.simulation_id}</strong> to Department{' '}
              <strong>{selectedSim.department_id}</strong> and dispatches one accountable task (
              {integrationStatus?.integration_mode || 'MOCK_SERVICENOW'}).
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Accountable Owner / Department Lead
                </label>
                <input
                  type="text"
                  value={assignedOwner}
                  onChange={(e) => setAssignedOwner(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Target Completion Deadline
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Accountability Mandate / Review Note
                </label>
                <textarea
                  rows={2}
                  value={approvalNotes}
                  onChange={(e) => setApprovalNotes(e.target.value)}
                  placeholder="e.g., Reallocate intake triage hours for D001 prior to exam peak."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedSim(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleApprove}
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {submitting ? 'Dispatching...' : 'Approve & Dispatch Ticket'}
              </button>
            </div>
          </div>
        </div>
      )}

      <section className="min-w-0 rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Institutional Tasks ({filteredTasks.length})
            </h2>
            <p className="text-xs text-muted">
              Task execution updates separately from outcome verification in Track Results.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {(['all', 'pending', 'in_progress', 'completed', 'cancelled'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-md px-2.5 py-1 font-medium capitalize ${
                    statusFilter === st
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              )
            )}
          </div>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Loading institutional tasks...
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                  <th className="py-2.5 pr-3">Task &amp; Ticket</th>
                  <th className="py-2.5 pr-3">Lineage Chain</th>
                  <th className="py-2.5 pr-3">Responsible Dept</th>
                  <th className="py-2.5 pr-3">Deadline</th>
                  <th className="py-2.5 pr-3">Execution Status</th>
                  <th className="py-2.5 text-right">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTasks.map((task) => (
                  <tr key={task.task_id} className="align-top hover:bg-slate-50/70">
                    <td className="py-3 pr-3">
                      <div className="font-medium text-slate-900">{task.title}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-mono font-semibold text-slate-700">
                          {task.task_id}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 font-mono text-[11px] text-indigo-800">
                          <ExternalLink className="h-3 w-3" />
                          {task.external_ticket_number}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          {task.integration_mode === 'SERVICENOW_LIVE'
                            ? 'ServiceNow Live'
                            : 'Mock ServiceNow'}
                        </span>
                        {task.scenario_id && (
                          <span className="rounded bg-purple-50 px-1.5 py-0.5 font-mono text-[10px] text-purple-700">
                            Fixture {task.scenario_id}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 pr-3">
                      <div className="inline-flex flex-wrap items-center gap-1 rounded bg-slate-100 px-2 py-1 font-mono text-xs text-slate-700">
                        <Layers className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                        <span className="break-all">
                          {task.finding_id} → {task.simulation_id} → {task.intervention_id}
                        </span>
                      </div>
                      {task.approved_by && (
                        <div className="mt-1 text-[11px] text-slate-500">
                          Approved by {task.approved_by}
                        </div>
                      )}
                    </td>

                    <td className="py-3 pr-3">
                      <div className="font-medium text-slate-800">
                        {task.department_name || task.department_id}
                      </div>
                      <div className="font-mono text-xs text-slate-500">
                        {task.assigned_owner || task.department_id}
                      </div>
                    </td>

                    <td className="py-3 pr-3">
                      <span className="inline-flex items-center gap-1 text-xs text-slate-700">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {task.due_date}
                      </span>
                    </td>

                    <td className="py-3 pr-3">
                      <select
                        aria-label={`Status for ${task.task_id}`}
                        value={task.status}
                        onChange={(e) =>
                          handleStatusChange(task.task_id, e.target.value as TaskStatus)
                        }
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                          STATUS_BADGES[task.status]
                        }`}
                      >
                        <option value="pending">Pending</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>

                    <td className="py-3 text-right">
                      <Link
                        to={buildContextLink('/recovery', {
                          finding_id: task.finding_id,
                          department_id: task.department_id,
                          simulation_id: task.simulation_id,
                          intervention_id: task.intervention_id,
                          task_id: task.task_id,
                        })}
                        className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Inspect Outcome</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
