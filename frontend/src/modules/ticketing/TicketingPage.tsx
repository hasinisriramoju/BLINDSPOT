import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Layers,
  ShieldCheck,
} from 'lucide-react'
import {
  approveIntervention,
  fetchSimulations,
  fetchTasks,
  type InstitutionalTaskItem,
  type SimulationCandidate,
  type TaskStatus,
  updateTaskStatus,
} from '@/services/workflowApi'
import { extractApiError } from '@/services/api'

const STATUS_BADGES: Record<TaskStatus, string> = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  in_progress: 'bg-blue-50 text-blue-800 border-blue-200',
  completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
}

export default function TicketingPage() {
  const [simulations, setSimulations] = useState<SimulationCandidate[]>([])
  const [tasks, setTasks] = useState<InstitutionalTaskItem[]>([])
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedSim, setSelectedSim] = useState<SimulationCandidate | null>(null)
  const [dueDate, setDueDate] = useState('2026-12-17')
  const [approvalNotes, setApprovalNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function loadData() {
    setLoading(true)
    setError(null)
    try {
      const [simList, taskList] = await Promise.all([
        fetchSimulations(),
        fetchTasks(),
      ])
      setSimulations(simList)
      setTasks(taskList)
    } catch (err) {
      setError(extractApiError(err).detail)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [])

  async function handleApprove() {
    if (!selectedSim || !selectedSim.feasible) return
    setSubmitting(true)
    setError(null)
    try {
      await approveIntervention({
        simulation_id: selectedSim.simulation_id,
        due_date: dueDate,
        approval_notes: approvalNotes || undefined,
      })
      setSelectedSim(null)
      setApprovalNotes('')
      await loadData()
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
  const filteredTasks =
    statusFilter === 'all'
      ? tasks
      : tasks.filter((t) => t.status === statusFilter)

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-teal-700">
            <ClipboardCheck className="h-4 w-4" />
            <span>Module 06 · Reverse Ticketing Engine</span>
            <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
              Synthetic dataset
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold text-slate-900">
            Institutional Action & Accountability Ledger
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Convert validated capacity simulations into human-approved institutional tasks with end-to-end finding, department, and outcome traceability.
          </p>
        </div>

        <Link
          to="/recovery"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <span>View Demand Recovery</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Simulations Awaiting Human Approval ({pendingApprovals.length})
            </h2>
            <p className="text-xs text-slate-500">
              No automated institutional ticket is dispatched until leadership reviews assumptions and approves responsibility. Infeasible simulations are blocked.
            </p>
          </div>
        </div>

        {pendingApprovals.length === 0 ? (
          <p className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">
            All persisted simulations have been reviewed and dispatched. Run a new scenario in the{' '}
            <Link to="/simulator" className="font-medium text-teal-700 underline">
              Intervention Simulator
            </Link>{' '}
            to queue another action.
          </p>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {pendingApprovals.map((sim) => (
              <div
                key={sim.simulation_id}
                className={`flex flex-col justify-between rounded-lg border p-4 ${
                  sim.feasible
                    ? 'border-slate-200 bg-slate-50/60'
                    : 'border-rose-200 bg-rose-50/30'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded bg-teal-100 px-2 py-0.5 font-mono font-semibold text-teal-900">
                      {sim.simulation_id}
                    </span>
                    <span className="rounded bg-slate-200 px-2 py-0.5 font-mono text-slate-700">
                      Finding {sim.finding_id}
                    </span>
                    <span className="rounded bg-slate-200 px-2 py-0.5 font-mono text-slate-700">
                      Dept {sim.department_id}
                    </span>
                    {!sim.feasible && (
                      <span className="rounded bg-rose-100 px-2 py-0.5 font-semibold text-rose-800">
                        Infeasible
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 text-sm font-semibold capitalize text-slate-900">
                    {sim.strategy.replace(/_/g, ' ')}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Projected capacity: <strong>{sim.projected_weekly_capacity} slots/wk</strong> ·
                    Projected wait proxy: <strong>{sim.projected_wait_days} days</strong> ·
                    Cost: <span className="capitalize">{sim.estimated_cost}</span>
                  </p>
                  {sim.assumptions?.length > 0 && (
                    <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-slate-500">
                      {sim.assumptions.map((a, idx) => (
                        <li key={idx}>{a}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="mt-4 flex justify-end">
                  {sim.feasible ? (
                    <button
                      type="button"
                      onClick={() => setSelectedSim(sim)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      <span>Review & Approve Task</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700">
                      Infeasible · Cannot Approve
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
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
              <strong>{selectedSim.department_id}</strong> and dispatches one accountable task.
            </p>

            <div className="mt-4 space-y-3">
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

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Dispatched Institutional Tasks ({filteredTasks.length})
            </h2>
            <p className="text-xs text-slate-500">
              Marking a task completed records execution only—observed wellbeing recovery must be verified separately in Demand Recovery.
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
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
                  <th className="py-2.5 pr-3">Task & Ticket</th>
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
                      <div className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1 font-mono text-xs text-slate-700">
                        <Layers className="h-3.5 w-3.5 text-slate-500" />
                        <span>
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
                        {task.department_id}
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
                        to="/recovery"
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