import { useState } from 'react'
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ActionLink,
  Card,
  ChartContainer,
  DataModeLabel,
  EvidenceStatus,
  InsufficientEvidenceState,
  MetricExplanation,
} from '@/components/ui'
import type { DashboardResponse, WeeklyDemandPoint } from '@/types'
import {
  formatCapacityPressure,
  formatMetricValue,
  type InstitutionalLens,
} from '@/modules/dashboard/utils/formatters'
import { buildModuleContextLink } from '@/modules/dashboard/utils/contextLinks'

interface LensInvestigationPanelProps {
  data: DashboardResponse
  lens: InstitutionalLens
  selectedDepartmentId: string
  onSelectDepartment: (deptId: string) => void
  findingId?: string
  hideModuleLink?: boolean
}

export function LensInvestigationPanel({
  data,
  lens,
  selectedDepartmentId,
  onSelectDepartment,
  findingId,
  hideModuleLink = false,
}: LensInvestigationPanelProps) {
  const [selectedWeek, setSelectedWeek] = useState<WeeklyDemandPoint | null>(null)

  const activeWeek =
    selectedWeek && data.historical_trend.some((w) => w.week_start === selectedWeek.week_start)
      ? selectedWeek
      : data.historical_trend[data.historical_trend.length - 1] ?? null

  if (lens === 'demand') {
    return (
      <Card
        id="contextual-investigation-panel"
        role="tabpanel"
        aria-label="Demand Pressure Investigation"
        className="space-y-5"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-foreground">
                Demand vs. Weekly Appointment Capacity
              </h2>
              <DataModeLabel mode={data.data_mode} />
            </div>
            <p className="mt-0.5 text-xs text-muted">
              Unique booking attempts and referral volume compared against available{' '}
              {data.effort_summary.department_id} slots. Click a weekly bar to inspect details.
            </p>
          </div>
          <ActionLink
            to={buildModuleContextLink('/demand', {
              finding_id: 'F003',
              department_id: selectedDepartmentId,
              start_date: data.reporting_period.start_date,
              end_date: data.reporting_period.end_date,
            })}
            variant="button"
          >
            Open Hidden Student Needs
          </ActionLink>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <ChartContainer
              title="Weekly Booking Attempts vs. Slot Capacity"
              subtitle={`Window: ${data.reporting_period.start_date} to ${data.reporting_period.end_date}`}
              isEmpty={data.historical_trend.length === 0}
              emptyMessage="No complete 7-day capacity or booking weeks overlap this reporting period."
              footer="Referral events and booking attempts are tracked as separate metrics; last two days without weekly workload rows are not extrapolated."
            >
              <ResponsiveContainer width="100%" height={260}>
                <ComposedChart
                  data={data.historical_trend}
                  onClick={(state) => {
                    const idx = state?.activeTooltipIndex
                    if (typeof idx === 'number' && data.historical_trend[idx]) {
                      setSelectedWeek(data.historical_trend[idx])
                    }
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="week_label" tick={{ fontSize: 12, fill: '#64748B' }} />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#64748B' }}
                    label={{
                      value: 'Requests / Slots',
                      angle: -90,
                      position: 'insideLeft',
                      style: { fontSize: 11, fill: '#64748B' },
                    }}
                  />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="booking_attempts"
                    name="Booking attempts"
                    fill="#142D3B"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="abandoned_attempts"
                    name="Abandoned attempts"
                    fill="#B45309"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="weekly_capacity"
                    name="Available slots/wk"
                    stroke="#168575"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </ChartContainer>
          </div>

          <div className="space-y-3">
            <div className="rounded-xl border border-border bg-background/60 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Selected Week Detail
                </span>
                <EvidenceStatus status="observed" />
              </div>

              {activeWeek ? (
                <dl className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-muted">Week starting</dt>
                    <dd className="font-medium tabular-nums">{activeWeek.week_start}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted">Incoming referrals</dt>
                    <dd className="font-medium tabular-nums">{activeWeek.incoming_referrals}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted">Booking attempts</dt>
                    <dd className="font-medium tabular-nums">{activeWeek.booking_attempts}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted">Abandoned attempts</dt>
                    <dd className="font-medium text-warning tabular-nums">
                      {activeWeek.abandoned_attempts}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted">Weekly capacity</dt>
                    <dd className="font-medium text-accent tabular-nums">
                      {activeWeek.weekly_capacity} slots
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-border pt-1.5">
                    <dt className="font-medium text-foreground">Weekly shortage</dt>
                    <dd className="font-semibold text-danger tabular-nums">
                      {activeWeek.capacity_shortage} slots
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="text-xs text-muted">
                  No weekly capacity data available for this window.
                </p>
              )}
            </div>

            <MetricExplanation
              title="Referral growth vs. booking attempts"
              formula="(current - previous) / previous × 100"
              explanation={`Period referrals rose from ${data.demand_summary.visible_referrals_previous} to ${data.demand_summary.visible_referrals_current}. Abandoned attempts (${data.demand_summary.abandoned_booking_attempts}) are tracked separately and never summed with referrals or anonymous feedback (${data.demand_summary.anonymous_reports}).`}
            />
          </div>
        </div>
      </Card>
    )
  }

  if (lens === 'fragmentation') {
    const selectedDept = data.department_summaries.find(
      (d) => d.department_id === selectedDepartmentId
    )
    return (
      <Card
        id="contextual-investigation-panel"
        role="tabpanel"
        aria-label="Service Fragmentation Investigation"
        className="space-y-5"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-foreground">
                12-Department Capacity &amp; Operational Friction Context
              </h2>
              <EvidenceStatus status={data.effort_summary.evidence_status} />
            </div>
            <p className="mt-0.5 text-xs text-muted">
              Select any department to inspect capacity and administrative workload from Staff Workload Intelligence. Cross-department referral pathway edges are only shown where recorded.
            </p>
          </div>
          {!hideModuleLink && (
            <ActionLink
              to={buildModuleContextLink('/human-effort', {
                finding_id: findingId || 'F002',
                department_id: selectedDepartmentId,
                start_date: data.reporting_period.start_date,
                end_date: data.reporting_period.end_date,
              })}
              variant="button"
            >
              Open Staff Workload
            </ActionLink>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {data.department_summaries.map((dept) => {
            const active = dept.department_id === selectedDepartmentId
            return (
              <button
                key={dept.department_id}
                type="button"
                onClick={() => onSelectDepartment(dept.department_id)}
                className={`rounded-lg border p-3 text-left text-xs transition-colors motion-reduce:transition-none ${
                  active
                    ? 'border-accent bg-accent/5 ring-1 ring-accent'
                    : 'border-border bg-surface hover:bg-background'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[11px] text-muted">
                  <span>{dept.department_id}</span>
                  <span>
                    {dept.current_wait_days !== null ? `${dept.current_wait_days}d wait` : 'N/A'}
                  </span>
                </div>
                <p className="mt-1 truncate font-semibold text-foreground">
                  {dept.department_name}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  {dept.weekly_capacity ?? 'N/A'} slots · {dept.administrative_hours ?? 'N/A'}h admin
                </p>
              </button>
            )
          })}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-border bg-background/60 p-4 text-xs space-y-2">
            <h3 className="font-semibold text-foreground">
              Selected: {selectedDept?.department_name || selectedDepartmentId}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-muted">Productive hrs/wk:</span>{' '}
                <strong className="tabular-nums">
                  {formatMetricValue(selectedDept?.productive_hours, 'h')}
                </strong>
              </div>
              <div>
                <span className="text-muted">Admin hrs/wk:</span>{' '}
                <strong className="tabular-nums">
                  {formatMetricValue(selectedDept?.administrative_hours, 'h')}
                </strong>
              </div>
              <div>
                <span className="text-muted">Handoff count:</span>{' '}
                <strong>
                  {selectedDept?.handoff_count !== null &&
                  selectedDept?.handoff_count !== undefined
                    ? selectedDept.handoff_count
                    : 'Awaiting data'}
                </strong>
              </div>
              <div>
                <span className="text-muted">Process Friction Index:</span>{' '}
                <strong>
                  {data.effort_summary.hei_score !== null
                    ? `${data.effort_summary.hei_score}/100`
                    : 'Awaiting calculation'}
                </strong>
              </div>
            </div>
          </div>

          <InsufficientEvidenceState
            compact
            title={
              data.module_availability.effort_module
                ? 'Cross-department referral pathway matrix unavailable in seed dataset'
                : 'Cross-department referral pathways partially unavailable'
            }
            description={
              data.module_availability.effort_module
                ? 'Staff Workload Intelligence is integrated for departmental hours and capacity. Inter-departmental referral edges and handoff acceptance timestamps are not populated across D002–D012 in this synthetic dataset and are never fabricated.'
                : 'Showing verified departmental weekly capacity and administrative hours. Cross-department referral edges require inter-departmental handoff timestamps.'
            }
          />
        </div>
      </Card>
    )
  }

  // Access lens
  const weeklyCapacity = data.primary_metrics.weekly_appointment_capacity.value
  const avgWeeklyAttempts =
    data.historical_trend.length > 0
      ? Math.round(
          data.historical_trend.reduce((acc, pt) => acc + pt.booking_attempts, 0) /
            data.historical_trend.length
        )
      : null
  const pressureText = formatCapacityPressure(avgWeeklyAttempts, weeklyCapacity)
  const capPct =
    weeklyCapacity && avgWeeklyAttempts
      ? Math.min(100, Math.round((weeklyCapacity / avgWeeklyAttempts) * 100))
      : 0

  return (
    <Card
      id="contextual-investigation-panel"
      role="tabpanel"
      aria-label="Access Delay Investigation"
      className="space-y-5"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-foreground">
              Waiting List, Appointment Capacity &amp; Access Pressure
            </h2>
            <EvidenceStatus status={data.primary_metrics.typical_first_appointment_wait.evidence_status} />
          </div>
          <p className="mt-0.5 text-xs text-muted">
            Compares available clinical appointment slots against active queue and incoming booking pressure.
          </p>
        </div>
        <ActionLink
          to={buildModuleContextLink('/simulator', {
            finding_id: 'F001',
            department_id: selectedDepartmentId,
            start_date: data.reporting_period.start_date,
            end_date: data.reporting_period.end_date,
          })}
          variant="button"
        >
          Simulate Capacity Options
        </ActionLink>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-background/60 p-4">
          <p className="text-xs text-muted">Active Waiting List</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {formatMetricValue(data.primary_metrics.active_waiting_list.value)}
          </p>
          <p className="mt-1 text-[11px] text-muted">Queue backlog requests</p>
        </div>
        <div className="rounded-xl border border-border bg-background/60 p-4">
          <p className="text-xs text-muted">Median Completed Wait</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {formatMetricValue(data.primary_metrics.typical_first_appointment_wait.value, ' days')}
          </p>
          <p className="mt-1 text-[11px] text-muted">Queue age tracked separately</p>
        </div>
        <div className="rounded-xl border border-border bg-background/60 p-4">
          <p className="text-xs text-muted">Weekly Capacity</p>
          <p className="mt-1 text-2xl font-semibold text-accent tabular-nums">
            {formatMetricValue(weeklyCapacity, ' slots')}
          </p>
          <p className="mt-1 text-[11px] text-muted">
            Shortage: {formatMetricValue(data.weekly_capacity_shortage.value, ' slots/wk')}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-background/60 p-4">
          <p className="text-xs text-muted">Capacity Pressure Ratio</p>
          <p className="mt-1 text-2xl font-semibold text-warning tabular-nums">
            {pressureText}
          </p>
          <p className="mt-1 text-[11px] text-muted">
            {avgWeeklyAttempts !== null ? `${avgWeeklyAttempts}/wk avg attempts` : 'Unavailable'}
          </p>
        </div>
      </div>

      <div className="space-y-2 rounded-xl border border-border bg-background/40 p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-foreground">
            Weekly Slot Coverage vs. Incoming Booking Attempts
          </span>
          <span className="tabular-nums text-muted">
            {weeklyCapacity ?? 'N/A'} slots / {avgWeeklyAttempts ?? 'N/A'} attempts
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={capPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Weekly slot coverage percentage"
          className="h-3 w-full overflow-hidden rounded-full bg-slate-200"
        >
          <div
            className="h-full bg-accent transition-all motion-reduce:transition-none"
            style={{ width: `${capPct}%` }}
          />
        </div>
        <p className="text-xs text-muted">
          Capacity pressure is an operational demand-to-slot ratio, not a clinical risk score.
          30-minute slot duration is a synthetic assumption (never shorten sessions merely for throughput).
          Potential admin recovery ({formatMetricValue(data.recoverable_staff_hours.value, ' hrs/wk')})
          does not automatically become clinical capacity without leadership review in the Solution Simulator.
        </p>
      </div>
    </Card>
  )
}
