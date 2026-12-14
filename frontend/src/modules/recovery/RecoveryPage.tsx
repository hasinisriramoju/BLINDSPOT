import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { DataModeLabel } from '@/components/ui/DataModeLabel'
import { PageHeader } from '@/components/ui/PageHeader'
import { useDecisionContext } from '@/hooks/useDecisionContext'
import {
  fetchRecoveryOutcomes,
  reassessRecoveryOutcome,
  type RecoveryOutcomeItem,
  type TaskStatus,
  updateTaskStatus,
  type VerificationStatus,
} from '@/services/workflowApi'
import { extractApiError } from '@/services/api'

const VERIFICATION_META: Record<
  VerificationStatus,
  { label: string; badge: string; description: string }
> = {
  improved: {
    label: 'Verified Improved',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    description:
      'Observed wait days and booking abandonment rate both improved across comparable completed windows.',
  },
  no_improvement: {
    label: 'Ineffective · No Improvement',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    description:
      'Task completed, but wait time and abandonment rate remained unchanged.',
  },
  worsened: {
    label: 'Worsened · Escalation Required',
    badge: 'bg-rose-50 text-rose-800 border-rose-200',
    description:
      'Wait time and abandonment rate deteriorated post-intervention.',
  },
  review_required: {
    label: 'Review Required · Unverified Window or Signals',
    badge: 'bg-purple-50 text-purple-800 border-purple-200',
    description:
      'Incomplete observation period, missing denominator, incomparable windows, or mixed signals prevent verification.',
  },
  pending: {
    label: 'Pending Measurement',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    description:
      'Awaiting completed task execution and post-implementation observation.',
  },
}

const SCENARIO_FILTERS = [
  { id: 'all', label: 'All (Live + Historical Demos)' },
  { id: 'live', label: 'Live Approved Interventions' },
  { id: 'CASE01', label: 'Historical Demo: Improved' },
  { id: 'CASE02', label: 'Historical Demo: Unchanged' },
  { id: 'CASE03', label: 'Historical Demo: Worsened' },
  { id: 'CASE04', label: 'Historical Demo: Pending' },
] as const

const FIXTURE_READABLE_TITLE: Record<string, string> = {
  CASE01: 'Successful capacity expansion',
  CASE02: 'Completed task with unchanged access',
  CASE03: 'Access worsened after demand surge',
  CASE04: 'Approved action awaiting observation',
}

export default function RecoveryPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { context, syncFromSearchParams, updateDecisionContext, buildContextLink } =
    useDecisionContext()

  const requestedOutcomeId =
    searchParams.get('outcome_id') ?? context.outcome_id ?? null
  const requestedTaskId =
    searchParams.get('task_id') ?? context.task_id ?? null
  const requestedInterventionId =
    searchParams.get('intervention_id') ?? context.intervention_id ?? null

  const [outcomes, setOutcomes] = useState<RecoveryOutcomeItem[]>([])
  const [scenarioFilter, setScenarioFilter] = useState<string>('all')
  const [selectedId, setSelectedId] = useState<string | null>(
    requestedOutcomeId
  )
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [reviewNotes, setReviewNotes] = useState('')
  const [afterWaitInput, setAfterWaitInput] = useState<string>('')
  const [afterAbandonInput, setAfterAbandonInput] = useState<string>('')
  const [afterAttemptsInput, setAfterAttemptsInput] = useState<string>('')
  const [afterPeriodStart, setAfterPeriodStart] = useState<string>('')
  const [afterPeriodEnd, setAfterPeriodEnd] = useState<string>('')
  const [triggerReassessment, setTriggerReassessment] = useState<boolean>(true)
  const [savingReview, setSavingReview] = useState(false)
  const [updatingTask, setUpdatingTask] = useState(false)

  useEffect(() => {
    syncFromSearchParams(searchParams)
  }, [searchParams, syncFromSearchParams])

  const selectMatchedOutcome = useCallback(
    (list: RecoveryOutcomeItem[]): RecoveryOutcomeItem | null => {
      if (list.length === 0) return null
      return (
        (requestedOutcomeId &&
          list.find((o) => o.outcome_id === requestedOutcomeId)) ||
        (requestedTaskId &&
          list.find((o) => o.task_id === requestedTaskId)) ||
        (requestedInterventionId &&
          list.find((o) => o.intervention_id === requestedInterventionId)) ||
        list.find((o) => !o.is_fixture) ||
        list[0]
      )
    },
    [requestedOutcomeId, requestedTaskId, requestedInterventionId]
  )

  const refreshOutcomes = useCallback(async () => {
    setError(null)
    try {
      const list = await fetchRecoveryOutcomes()
      setOutcomes(list)
      setSelectedId((prev) => {
        if (prev && list.some((o) => o.outcome_id === prev)) return prev
        return selectMatchedOutcome(list)?.outcome_id ?? null
      })
    } catch (err) {
      setError(extractApiError(err).detail)
    } finally {
      setLoading(false)
    }
  }, [selectMatchedOutcome])

  useEffect(() => {
    let active = true
    fetchRecoveryOutcomes()
      .then((list) => {
        if (!active) return
        setOutcomes(list)
        const matched = selectMatchedOutcome(list)
        if (matched) {
          setSelectedId(matched.outcome_id)
          setReviewNotes(matched.review_notes || '')
          setAfterWaitInput(
            matched.after_wait_days !== null ? String(matched.after_wait_days) : ''
          )
          setAfterAbandonInput(
            matched.after_abandoned_attempts !== null
              ? String(matched.after_abandoned_attempts)
              : ''
          )
          setAfterAttemptsInput(
            matched.after_booking_attempts !== null &&
              matched.after_booking_attempts !== undefined
              ? String(matched.after_booking_attempts)
              : ''
          )
        }
        setError(null)
      })
      .catch((err) => {
        if (active) setError(extractApiError(err).detail)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [selectMatchedOutcome])

  const visibleOutcomes = outcomes.filter((o) => {
    if (scenarioFilter === 'all') return true
    if (scenarioFilter === 'live') return !o.scenario_id && !o.is_fixture
    return o.scenario_id === scenarioFilter
  })

  const activeOutcome =
    visibleOutcomes.find((o) => o.outcome_id === selectedId) ||
    visibleOutcomes[0] ||
    null

  function openReassessmentForm(item: RecoveryOutcomeItem) {
    setSelectedId(item.outcome_id)
    setReviewNotes(item.review_notes || '')
    setAfterWaitInput(
      item.after_wait_days !== null ? String(item.after_wait_days) : ''
    )
    setAfterAbandonInput(
      item.after_abandoned_attempts !== null
        ? String(item.after_abandoned_attempts)
        : ''
    )
    setAfterAttemptsInput(
      item.after_booking_attempts !== null &&
        item.after_booking_attempts !== undefined
        ? String(item.after_booking_attempts)
        : ''
    )
    setAfterPeriodStart('')
    setAfterPeriodEnd('')
    setError(null)

    if (!item.is_fixture) {
      updateDecisionContext({
        finding_id: item.finding_id,
        department_id: item.department_id,
        simulation_id: item.simulation_id,
        intervention_id: item.intervention_id,
        task_id: item.task_id,
        outcome_id: item.outcome_id,
      })
      const next = new URLSearchParams(searchParams)
      next.set('outcome_id', item.outcome_id)
      next.set('task_id', item.task_id)
      next.set('intervention_id', item.intervention_id)
      next.set('finding_id', item.finding_id)
      next.set('department_id', item.department_id)
      setSearchParams(next, { replace: true })
    }
  }

  async function handleTaskExecutionUpdate(nextStatus: TaskStatus) {
    if (!activeOutcome || updatingTask) return
    setUpdatingTask(true)
    setError(null)
    try {
      await updateTaskStatus(activeOutcome.task_id, nextStatus)
      await refreshOutcomes()
    } catch (err) {
      setError(extractApiError(err).detail)
    } finally {
      setUpdatingTask(false)
    }
  }

  async function handleSaveReassessment() {
    if (!activeOutcome || !reviewNotes.trim()) return
    setSavingReview(true)
    setError(null)
    try {
      await reassessRecoveryOutcome(activeOutcome.outcome_id, {
        review_notes: reviewNotes.trim(),
        trigger_reassessment: triggerReassessment,
        after_wait_days:
          afterWaitInput.trim() !== '' ? Number(afterWaitInput) : null,
        after_abandoned_attempts:
          afterAbandonInput.trim() !== '' ? Number(afterAbandonInput) : null,
        after_booking_attempts:
          afterAttemptsInput.trim() !== '' ? Number(afterAttemptsInput) : null,
        after_period_start: afterPeriodStart.trim() || null,
        after_period_end: afterPeriodEnd.trim() || null,
      })
      await refreshOutcomes()
    } catch (err) {
      setError(extractApiError(err).detail)
    } finally {
      setSavingReview(false)
    }
  }

  const waitChartData = activeOutcome
    ? [
      {
        stage: 'Baseline (Before)',
        days: activeOutcome.before_wait_days ?? 0,
        fill: '#64748B',
      },
      {
        stage: 'Projected Target',
        days: activeOutcome.projected_wait_days ?? 0,
        fill: '#487A9B',
      },
      {
        stage:
          activeOutcome.after_wait_days !== null
            ? 'Observed (After)'
            : 'Observed (Pending)',
        days: activeOutcome.after_wait_days ?? 0,
        fill:
          activeOutcome.verification_status === 'improved'
            ? '#168575'
            : activeOutcome.verification_status === 'worsened'
            ? '#B91C1C'
            : activeOutcome.verification_status === 'no_improvement'
            ? '#B45309'
            : '#CBD5E1',
      },
      ]
    : []

  const abandonmentChartData = activeOutcome
    ? [
      {
        stage: 'Baseline Abandoned',
        count: activeOutcome.before_abandoned_attempts ?? 0,
        fill: '#64748B',
      },
      {
        stage:
          activeOutcome.after_abandoned_attempts !== null
            ? 'Observed Abandoned'
            : 'Observed (Pending)',
        count: activeOutcome.after_abandoned_attempts ?? 0,
        fill:
          activeOutcome.verification_status === 'improved'
            ? '#168575'
            : activeOutcome.verification_status === 'worsened'
            ? '#B91C1C'
            : activeOutcome.verification_status === 'no_improvement'
            ? '#B45309'
            : '#CBD5E1',
      },
      ]
    : []

  const handleFilterChange = (nextFilter: string) => {
    setScenarioFilter(nextFilter)
    setError(null)
    const nextList = outcomes.filter((o) => {
      if (nextFilter === 'all') return true
      if (nextFilter === 'live') return !o.scenario_id && !o.is_fixture
      return o.scenario_id === nextFilter
    })
    const nextActive = nextList[0] ?? null
    if (nextActive) {
      setSelectedId(nextActive.outcome_id)
      setReviewNotes(nextActive.review_notes || '')
      setAfterWaitInput(
        nextActive.after_wait_days !== null ? String(nextActive.after_wait_days) : ''
      )
      setAfterAbandonInput(
        nextActive.after_abandoned_attempts !== null
          ? String(nextActive.after_abandoned_attempts)
          : ''
      )
      setAfterAttemptsInput(
        nextActive.after_booking_attempts !== null &&
          nextActive.after_booking_attempts !== undefined
          ? String(nextActive.after_booking_attempts)
          : ''
      )
      setAfterPeriodStart('')
      setAfterPeriodEnd('')
    }
  }

  const renderOutcomeCard = (item: RecoveryOutcomeItem) => {
    const meta = VERIFICATION_META[item.verification_status]
    const isSelected = activeOutcome?.outcome_id === item.outcome_id
    return (
      <button
        key={item.outcome_id}
        type="button"
        onClick={() => openReassessmentForm(item)}
        className={`rounded-xl border p-4 text-left transition ${
          isSelected
            ? 'border-teal-600 bg-teal-50/40 ring-1 ring-teal-600'
            : 'border-slate-200 bg-white hover:border-slate-300'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-semibold text-foreground">
            {item.scenario_id
              ? FIXTURE_READABLE_TITLE[item.scenario_id] || item.scenario_id
              : `${item.department_name || item.department_id} (${item.outcome_id})`}
          </span>
          <span className="shrink-0 font-mono text-[11px] text-muted">
            {item.scenario_id ? `Demo ${item.scenario_id}` : 'Live'}
          </span>
        </div>

        <div className="mt-2">
          <span
            className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.badge}`}
          >
            {meta.label}
          </span>
        </div>

        <div className="mt-3 space-y-1 text-xs text-slate-600">
          <div>
            Wait:{' '}
            <strong>
              {item.before_wait_days ?? '—'}d →{' '}
              {item.after_wait_days !== null ? `${item.after_wait_days}d` : 'Pending'}
            </strong>{' '}
            <span className="text-blue-700">
              (Proj: {item.projected_wait_days ?? '—'}d)
            </span>
          </div>
          <div>
            Abandoned:{' '}
            <strong>
              {item.before_abandoned_attempts ?? '—'} →{' '}
              {item.after_abandoned_attempts !== null
                ? item.after_abandoned_attempts
                : 'Pending'}
            </strong>
          </div>
        </div>
      </button>
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Track Results"
        description="Compare baseline metrics, simulated projections, and observed student access outcomes."
        badge={<DataModeLabel mode="synthetic" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={buildContextLink('/ticketing')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground hover:bg-background"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Assign an Action</span>
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-white hover:bg-accent/90"
            >
              <span>Return to Command Center</span>
            </Link>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground">
            Live Outcomes vs. Historical Demos
          </h2>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {SCENARIO_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => handleFilterChange(f.id)}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  scenarioFilter === f.id
                    ? 'bg-accent text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p className="py-6 text-sm text-slate-500">
            Loading recovery assessments...
          </p>
        ) : visibleOutcomes.length === 0 ? (
          <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
            No recovery outcomes in this filter yet.
          </p>
        ) : (
          <div className="space-y-4">
            {scenarioFilter === 'all' &&
              visibleOutcomes.some((o) => !o.is_fixture) &&
              visibleOutcomes.some((o) => o.is_fixture) && (
                <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                  Live Approved Interventions ({visibleOutcomes.filter((o) => !o.is_fixture).length})
                </p>
              )}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {visibleOutcomes
                .filter((o) => (scenarioFilter === 'all' ? !o.is_fixture : true))
                .map(renderOutcomeCard)}
            </div>

            {scenarioFilter === 'all' && visibleOutcomes.some((o) => o.is_fixture) && (
              <>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Historical Demonstration Scenarios (CASE01–CASE04 · Isolated)
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {visibleOutcomes.filter((o) => o.is_fixture).map(renderOutcomeCard)}
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {activeOutcome && (
        <section className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  {activeOutcome.is_fixture ? (
                    <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-semibold text-purple-800">
                      Historical Demo ({activeOutcome.scenario_id})
                    </span>
                  ) : (
                    <span className="rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
                      Live Approved
                    </span>
                  )}
                  <span className="font-mono text-[11px]">
                    {activeOutcome.outcome_id} · {activeOutcome.finding_id} · {activeOutcome.task_id}
                  </span>
                </div>
                <h3 className="mt-1 text-lg font-semibold text-foreground">
                  {activeOutcome.scenario_id
                    ? `${FIXTURE_READABLE_TITLE[activeOutcome.scenario_id] || activeOutcome.scenario_id} — `
                    : `${activeOutcome.department_name || activeOutcome.department_id} — `}
                  <span className="capitalize">
                    {activeOutcome.strategy.replace(/_/g, ' ')}
                  </span>
                </h3>
                <p className="mt-0.5 text-xs text-muted">
                  {VERIFICATION_META[activeOutcome.verification_status].description}
                </p>
              </div>

              <span
                className={`rounded-lg border px-3 py-1 text-xs font-semibold ${
                  VERIFICATION_META[activeOutcome.verification_status].badge
                }`}
              >
                {VERIFICATION_META[activeOutcome.verification_status].label}
              </span>
            </div>

            {!activeOutcome.is_fixture && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <div>
                  <span className="font-semibold text-slate-800">
                    Linked Task Status:
                  </span>{' '}
                  <span className="capitalize">{activeOutcome.task_status.replace('_', ' ')}</span>
                  {activeOutcome.implementation_date && (
                    <span className="ml-2 text-slate-600">
                      · Implementation documented: <strong>{activeOutcome.implementation_date}</strong>
                    </span>
                  )}
                </div>

                <label className="inline-flex items-center gap-2">
                  <span className="text-slate-600">Update task:</span>
                  <select
                    disabled={updatingTask}
                    aria-label="Update linked institutional task status"
                    value={activeOutcome.task_status}
                    onChange={(e) =>
                      handleTaskExecutionUpdate(e.target.value as TaskStatus)
                    }
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium"
                  >
                    <option value="pending">Pending</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </label>
              </div>
            )}

            {/* Visual Baseline -> Projected -> Observed Milestone Strip */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-xl border border-border bg-background/60 p-3">
                <p className="text-muted">Baseline ({activeOutcome.before_period})</p>
                <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                  {activeOutcome.before_wait_days ?? '—'}d wait
                </p>
                <p className="text-[11px] text-muted tabular-nums">
                  {activeOutcome.before_abandoned_attempts ?? '—'} abandoned
                </p>
              </div>
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3">
                <p className="text-blue-900">Projected Target (Estimate)</p>
                <p className="mt-1 text-xl font-semibold text-blue-900 tabular-nums">
                  {activeOutcome.projected_wait_days ?? '—'}d wait
                </p>
                <p className="text-[11px] text-blue-800">
                  Model proxy, not observed
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface p-3">
                <p className="text-muted">Observed ({activeOutcome.after_period})</p>
                <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                  {activeOutcome.after_wait_days !== null
                    ? `${activeOutcome.after_wait_days}d wait`
                    : 'Pending'}
                </p>
                <p className="text-[11px] text-muted tabular-nums">
                  {activeOutcome.after_abandoned_attempts !== null
                    ? `${activeOutcome.after_abandoned_attempts} abandoned`
                    : 'Awaiting window'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              {activeOutcome.verification_status === 'pending' &&
              !activeOutcome.observation_complete ? (
                <span className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 font-medium text-muted">
                  Awaiting post-implementation measurements
                </span>
              ) : activeOutcome.period_comparison_note ? (
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-medium ${
                    activeOutcome.period_comparable === false
                      ? 'border-rose-200 bg-rose-50 text-rose-800'
                      : 'border-teal-200 bg-teal-50 text-teal-800'
                  }`}
                >
                  {activeOutcome.period_comparison_note}
                </span>
              ) : null}
              {activeOutcome.baseline_validation_note && (
                <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-slate-600">
                  {activeOutcome.baseline_validation_note}
                </span>
              )}
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Median Wait Days (Baseline vs. Projected vs. Observed)
                </h4>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={waitChartData}
                      margin={{ top: 10, right: 10, left: -15, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="stage"
                        tick={{ fontSize: 10 }}
                        interval={0}
                        angle={-12}
                        textAnchor="end"
                      />
                      <YAxis tick={{ fontSize: 11 }} unit="d" />
                      <Tooltip />
                      <Bar
                        dataKey="days"
                        name="Wait Days"
                        fill="#487A9B"
                        radius={[6, 6, 0, 0]}
                        isAnimationActive={false}
                      >
                        {waitChartData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Abandoned Booking Attempts (Before Denom:{' '}
                  {activeOutcome.before_booking_attempts ?? 'N/A'} · After Denom:{' '}
                  {activeOutcome.after_booking_attempts ?? 'Pending'})
                </h4>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={abandonmentChartData}
                      margin={{ top: 10, right: 10, left: -10, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip />
                      <Bar
                        dataKey="count"
                        name="Abandoned Attempts"
                        fill="#64748B"
                        radius={[6, 6, 0, 0]}
                        isAnimationActive={false}
                      >
                        {abandonmentChartData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Outcome Review &amp; Reassessment
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Record completed post-implementation observations (must begin strictly after task completion and use an equal-length reporting window).
              </p>

              {(activeOutcome.verification_status === 'no_improvement' ||
                activeOutcome.verification_status === 'worsened' ||
                activeOutcome.verification_status === 'review_required' ||
                activeOutcome.reassessment_required) && (
                <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-4 w-4 text-amber-700" />
                    <span>Review or Reassessment Needed</span>
                  </div>
                  <p className="mt-1">
                    {activeOutcome.period_is_future
                      ? 'Observation window is still in progress or scheduled in the future; outcomes cannot be certified yet.'
                      : 'Observed impact did not certify a completed improvement. Review measurements or re-simulate another capacity strategy.'}
                  </p>
                  <Link
                    to={buildContextLink('/simulator', {
                      finding_id: activeOutcome.finding_id,
                      department_id: activeOutcome.department_id,
                    })}
                    className="mt-2 inline-flex items-center gap-1 font-semibold text-teal-800 underline"
                  >
                    <span>
                      Re-open Intervention Simulator for {activeOutcome.finding_id}
                    </span>
                  </Link>
                </div>
              )}

              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Observed Wait (Days)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={afterWaitInput}
                      onChange={(e) => setAfterWaitInput(e.target.value)}
                      placeholder="null = pending"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Observed Abandoned
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={afterAbandonInput}
                      onChange={(e) => setAfterAbandonInput(e.target.value)}
                      placeholder="null = pending"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Observed Total Booking Attempts (Denominator)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={afterAttemptsInput}
                    onChange={(e) => setAfterAttemptsInput(e.target.value)}
                    placeholder="Required for abandonment-rate comparison"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Post-Window Start
                    </label>
                    <input
                      type="date"
                      value={afterPeriodStart}
                      onChange={(e) => setAfterPeriodStart(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Post-Window End
                    </label>
                    <input
                      type="date"
                      value={afterPeriodEnd}
                      onChange={(e) => setAfterPeriodEnd(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Institutional Outcome Review Notes
                  </label>
                  <textarea
                    rows={3}
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder="Document post-period verification notes, bottlenecks, or rationale for reassessment..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={triggerReassessment}
                    onChange={(e) => setTriggerReassessment(e.target.checked)}
                    className="accent-teal-700"
                  />
                  <span>Flag intervention for institutional reassessment</span>
                </label>
              </div>
            </div>

            <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={savingReview || reviewNotes.trim().length < 3}
                onClick={handleSaveReassessment}
                className="w-full rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {savingReview ? 'Saving Assessment...' : 'Save Outcome Assessment'}
              </button>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  {activeOutcome.verification_status === 'improved' ? (
                    <TrendingDown className="h-3.5 w-3.5 text-emerald-600" />
                  ) : activeOutcome.verification_status === 'worsened' ? (
                    <TrendingUp className="h-3.5 w-3.5 text-rose-600" />
                  ) : (
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                  )}
                  Calculated dynamically
                </span>
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
                  Audit trail preserved
                </span>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
