import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  fetchRecoveryOutcomes,
  reassessRecoveryOutcome,
  type RecoveryOutcomeItem,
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
    description: 'Observed wait days and abandoned booking attempts both decreased.',
  },
  no_improvement: {
    label: 'Ineffective · No Improvement',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    description: 'Task completed, but wait time and abandonment remained unchanged.',
  },
  worsened: {
    label: 'Worsened · Escalation Required',
    badge: 'bg-rose-50 text-rose-800 border-rose-200',
    description: 'Wait time and abandoned attempts deteriorated post-intervention.',
  },
  review_required: {
    label: 'Mixed Signals · Review Required',
    badge: 'bg-purple-50 text-purple-800 border-purple-200',
    description: 'Metrics moved in conflicting directions; leadership review required.',
  },
  pending: {
    label: 'Pending Measurement',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    description: 'Awaiting completed task execution and post-window observation.',
  },
}

const SCENARIO_FILTERS = [
  { id: 'all', label: 'All Scenarios' },
  { id: 'CASE01', label: 'CASE01 · Improved' },
  { id: 'CASE02', label: 'CASE02 · No Improvement' },
  { id: 'CASE03', label: 'CASE03 · Worsened' },
  { id: 'CASE04', label: 'CASE04 · Pending' },
  { id: 'live', label: 'Live Approved' },
] as const

export default function RecoveryPage() {
  const [outcomes, setOutcomes] = useState<RecoveryOutcomeItem[]>([])
  const [scenarioFilter, setScenarioFilter] = useState<string>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [reviewNotes, setReviewNotes] = useState('')
  const [afterWaitInput, setAfterWaitInput] = useState<string>('')
  const [afterAbandonInput, setAfterAbandonInput] = useState<string>('')
  const [savingReview, setSavingReview] = useState(false)

  async function loadOutcomes() {
    setLoading(true)
    setError(null)
    try {
      const list = await fetchRecoveryOutcomes()
      setOutcomes(list)
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].outcome_id)
      }
    } catch (err) {
      setError(extractApiError(err).detail)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadOutcomes()
  }, [])

  const visibleOutcomes = outcomes.filter((o) => {
    if (scenarioFilter === 'all') return true
    if (scenarioFilter === 'live') return !o.scenario_id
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
  }

  async function handleSaveReassessment() {
    if (!activeOutcome || !reviewNotes.trim()) return
    setSavingReview(true)
    setError(null)
    try {
      await reassessRecoveryOutcome(activeOutcome.outcome_id, {
        review_notes: reviewNotes.trim(),
        trigger_reassessment: true,
        after_wait_days:
          afterWaitInput.trim() !== '' ? Number(afterWaitInput) : null,
        after_abandoned_attempts:
          afterAbandonInput.trim() !== '' ? Number(afterAbandonInput) : null,
      })
      await loadOutcomes()
    } catch (err) {
      setError(extractApiError(err).detail)
    } finally {
      setSavingReview(false)
    }
  }

  const waitChartData = activeOutcome
    ? [
        {
          stage: 'Baseline (Observed Before)',
          days: activeOutcome.before_wait_days ?? 0,
          fill: '#64748b',
        },
        {
          stage: 'Projected (Simulator Target)',
          days: activeOutcome.projected_wait_days ?? 0,
          fill: '#2563eb',
        },
        {
          stage:
            activeOutcome.after_wait_days !== null
              ? 'Observed (After Window)'
              : 'Observed (Pending)',
          days: activeOutcome.after_wait_days ?? 0,
          fill:
            activeOutcome.verification_status === 'improved'
              ? '#059669'
              : activeOutcome.verification_status === 'worsened'
              ? '#e11d48'
              : activeOutcome.verification_status === 'no_improvement'
              ? '#d97706'
              : '#cbd5e1',
        },
      ]
    : []

  const abandonmentChartData = activeOutcome
    ? [
        {
          stage: 'Baseline Abandoned',
          count: activeOutcome.before_abandoned_attempts ?? 0,
          fill: '#64748b',
        },
        {
          stage:
            activeOutcome.after_abandoned_attempts !== null
              ? 'Observed Abandoned'
              : 'Observed (Pending)',
          count: activeOutcome.after_abandoned_attempts ?? 0,
          fill:
            activeOutcome.verification_status === 'improved'
              ? '#059669'
              : activeOutcome.verification_status === 'worsened'
              ? '#e11d48'
              : activeOutcome.verification_status === 'no_improvement'
              ? '#d97706'
              : '#cbd5e1',
        },
      ]
    : []

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-teal-700">
            <RefreshCw className="h-4 w-4" />
            <span>Module 07 · Demand Recovery Engine</span>
            <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
              Synthetic dataset · Independent scenario evaluation
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold text-slate-900">
            Outcome Verification & Institutional Reassessment
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Compare pre-intervention baselines, simulator projections, and post-intervention observations across equal reporting windows and booking denominators.
          </p>
        </div>

        <Link
          to="/ticketing"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Reverse Ticketing</span>
        </Link>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-800">
              Tracked Interventions (Isolated Scenarios — Never Pooled)
            </h2>
            <p className="text-xs text-slate-500">
              CASE01–CASE04 remain isolated synthetic test scenarios; live approved interventions appear separately.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {SCENARIO_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setScenarioFilter(f.id)}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  scenarioFilter === f.id
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p className="py-6 text-sm text-slate-500">Loading recovery assessments...</p>
        ) : visibleOutcomes.length === 0 ? (
          <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
            No recovery outcomes in this filter yet.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {visibleOutcomes.map((item) => {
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
                    <span className="font-mono text-xs font-bold text-slate-800">
                      {item.outcome_id}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {item.scenario_id ? `${item.scenario_id} · ` : 'Live · '}
                      {item.finding_id} → {item.task_id}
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
                        {item.after_wait_days !== null
                          ? `${item.after_wait_days}d`
                          : 'Pending'}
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
            })}
          </div>
        )}
      </section>

      {activeOutcome && (
        <section className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-600">
                  <span>Outcome {activeOutcome.outcome_id}</span>
                  <span>·</span>
                  <span>Finding {activeOutcome.finding_id}</span>
                  <span>·</span>
                  <span>Sim {activeOutcome.simulation_id}</span>
                  <span>·</span>
                  <span>Task {activeOutcome.task_id} ({activeOutcome.task_status})</span>
                </div>
                <h3 className="mt-1 text-lg font-semibold text-slate-900">
                  {activeOutcome.department_name || activeOutcome.department_id} —{' '}
                  <span className="capitalize">
                    {activeOutcome.strategy.replace(/_/g, ' ')}
                  </span>
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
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

            <div className="flex flex-wrap gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-500" />
                Baseline ({activeOutcome.before_period})
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2.5 py-1 font-medium text-blue-800">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                Projected (Simulator Target)
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                Observed ({activeOutcome.after_period})
              </span>
              {activeOutcome.period_comparison_note && (
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-medium ${
                    activeOutcome.period_comparable === false
                      ? 'border-rose-200 bg-rose-50 text-rose-800'
                      : 'border-teal-200 bg-teal-50 text-teal-800'
                  }`}
                >
                  {activeOutcome.period_comparison_note}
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
                    <BarChart data={waitChartData} margin={{ top: 10, right: 10, left: -15, bottom: 20 }}>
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
                      <Bar dataKey="days" name="Wait Days" radius={[6, 6, 0, 0]}>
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
                  Abandoned Booking Attempts (Equal Denominator:{' '}
                  {activeOutcome.before_booking_attempts ?? 700})
                </h4>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={abandonmentChartData} margin={{ top: 10, right: 10, left: -10, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="count" name="Abandoned Attempts" radius={[6, 6, 0, 0]}>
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
                Outcome Review & Reassessment
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Record post-window observations or escalate ineffective/worsened interventions back to the Simulator.
              </p>

              {(activeOutcome.verification_status === 'no_improvement' ||
                activeOutcome.verification_status === 'worsened' ||
                activeOutcome.reassessment_required) && (
                <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-4 w-4 text-amber-700" />
                    <span>Reassessment Triggered</span>
                  </div>
                  <p className="mt-1">
                    Observed impact did not achieve recovery targets. Document root-cause barriers below and re-simulate an adjusted capacity strategy.
                  </p>
                  <Link
                    to="/simulator"
                    className="mt-2 inline-flex items-center gap-1 font-semibold text-teal-800 underline"
                  >
                    <span>Re-open Intervention Simulator for {activeOutcome.finding_id}</span>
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
                    Institutional Outcome Review Notes
                  </label>
                  <textarea
                    rows={4}
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder="Document post-period verification notes, bottlenecks, or rationale for reassessment..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={savingReview || !reviewNotes.trim()}
                onClick={handleSaveReassessment}
                className="w-full rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {savingReview ? 'Saving Assessment...' : 'Save Review & Flag Reassessment'}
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