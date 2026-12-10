import {
  ActionLink,
  Card,
  EvidenceStatus,
  InsufficientEvidenceState,
} from '@/components/ui'
import type { DashboardResponse } from '@/types'
import { formatMetricValue } from '@/modules/dashboard/utils/formatters'

interface HumanEffortOverviewProps {
  data: DashboardResponse
}

export function HumanEffortOverview({ data }: HumanEffortOverviewProps) {
  const { effort_summary, module_availability } = data
  const prod = effort_summary.productive_hours_per_week
  const admin = effort_summary.administrative_hours_per_week
  const recoverable = effort_summary.recoverable_admin_hours
  const total = (prod ?? 0) + (admin ?? 0)
  const adminShare = total > 0 && admin !== null ? Math.round((admin / total) * 100) : 0

  return (
    <Card className="flex flex-col justify-between gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-foreground">
              Department Workload &amp; Coordination Overview
            </h3>
            <EvidenceStatus status={effort_summary.evidence_status} />
            <span className="rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-muted">
              Operational friction (non-clinical)
            </span>
          </div>
          <p className="mt-0.5 text-xs text-muted">
            Staff time consumed by administrative processes in {effort_summary.department_id} — never a student health score.
          </p>
        </div>
        <ActionLink to="/human-effort">Explore Department Workload</ActionLink>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
        <div className="rounded-xl border border-border bg-background/60 p-3">
          <p className="text-[11px] text-muted">Process Friction Index</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">
            {effort_summary.hei_score !== null
              ? `${effort_summary.hei_score}/100`
              : 'Awaiting calculation'}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-background/60 p-3">
          <p className="text-[11px] text-muted">Productive hrs/wk</p>
          <p className="mt-1 text-lg font-semibold text-accent tabular-nums">
            {formatMetricValue(prod, 'h')}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-background/60 p-3">
          <p className="text-[11px] text-muted">Admin hrs/wk</p>
          <p className="mt-1 text-lg font-semibold text-warning tabular-nums">
            {formatMetricValue(admin, 'h')}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-background/60 p-3">
          <p className="text-[11px] text-muted">Potentially recoverable</p>
          <p className="mt-1 text-lg font-semibold text-success tabular-nums">
            {formatMetricValue(recoverable, 'h/wk')}
          </p>
        </div>
      </div>

      {total > 0 && (
        <div className="space-y-1.5 text-xs">
          <div className="flex justify-between text-muted">
            <span>Clinical vs. Administrative time share</span>
            <span className="tabular-nums">{adminShare}% administrative</span>
          </div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="bg-accent"
              style={{ width: `${100 - adminShare}%` }}
              title="Productive clinical hours"
            />
            <div
              className="bg-warning"
              style={{ width: `${adminShare}%` }}
              title="Administrative hours"
            />
          </div>
        </div>
      )}

      {!module_availability.effort_module && (
        <InsufficientEvidenceState
          compact
          title="Detailed handoff and friction scoring not yet connected"
          description="The Operational Friction Index (HEI) and cross-department handoff counts will appear once the Department Workload service is connected."
        />
      )}
    </Card>
  )
}
