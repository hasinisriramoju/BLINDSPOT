import { Clock, Network, TrendingUp } from 'lucide-react'
import { EvidenceStatus } from '@/components/ui'
import { cn } from '@/lib/utils'
import type { DashboardResponse } from '@/types'
import { formatMetricValue } from '@/modules/dashboard/utils/formatters'
import type { DashboardView } from '@/modules/dashboard/hooks/useDashboardData'

interface InstitutionalPulseProps {
  data: DashboardResponse
  activeView: DashboardView
  onOpenView: (view: 'demand' | 'coordination' | 'access') => void
}

export function InstitutionalPulse({
  data,
  activeView,
  onOpenView,
}: InstitutionalPulseProps) {
  const { official_scenario, primary_metrics, demand_summary, effort_summary } = data

  const panels = [
    {
      id: 'demand' as const,
      title: 'Demand Pressure',
      officialFact: `Official brief: +${official_scenario.referral_increase_percent}% referrals`,
      value: formatMetricValue(primary_metrics.referral_growth.value, '%', 'Unknown'),
      context:
        primary_metrics.referral_growth.value !== null
          ? `${effort_summary.department_id} Counselling: ${demand_summary.visible_referrals_previous} → ${demand_summary.visible_referrals_current} (${data.reporting_period.days}d)`
          : `${effort_summary.department_id} referral growth is Unknown (D001-only dataset)`,
      cta: 'Understand student demand',
      evidenceStatus: primary_metrics.referral_growth.evidence_status,
      Icon: TrendingUp,
      toneClass: 'text-danger',
    },
    {
      id: 'coordination' as const,
      title: 'Service Coordination',
      officialFact: `Official brief: ${official_scenario.department_count} departments`,
      value: formatMetricValue(
        primary_metrics.fragmented_departments.value,
        ' depts',
        'Unknown'
      ),
      context:
        effort_summary.administrative_hours_per_week !== null
          ? `${effort_summary.administrative_hours_per_week} hrs/wk admin workload in ${effort_summary.department_id}`
          : '12 support departments across university',
      cta: 'Find where staff time is lost',
      evidenceStatus: primary_metrics.fragmented_departments.evidence_status,
      Icon: Network,
      toneClass: 'text-warning',
    },
    {
      id: 'access' as const,
      title: 'Access Delay',
      officialFact: `Official brief: ${official_scenario.typical_wait_days}-day typical wait`,
      value: formatMetricValue(
        primary_metrics.typical_first_appointment_wait.value,
        ' days',
        'Unknown'
      ),
      context: `${formatMetricValue(primary_metrics.active_waiting_list.value)} in active queue · ${formatMetricValue(primary_metrics.weekly_appointment_capacity.value)} slots/wk`,
      cta: 'Explore appointment delays',
      evidenceStatus: primary_metrics.typical_first_appointment_wait.evidence_status,
      Icon: Clock,
      toneClass: 'text-primary',
    },
  ]

  return (
    <section aria-label="Institutional situation overview">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {panels.map((panel) => {
          const isSelected = activeView === panel.id
          const { Icon } = panel
          return (
            <button
              key={panel.id}
              type="button"
              onClick={() => onOpenView(panel.id)}
              aria-pressed={isSelected}
              className={cn(
                'group flex flex-col justify-between rounded-xl border bg-surface p-5 text-left transition-colors motion-reduce:transition-none',
                isSelected
                  ? 'border-accent ring-2 ring-accent/20'
                  : 'border-border hover:border-accent/60 hover:bg-background/40'
              )}
            >
              <div className="w-full space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
                    <Icon className="h-4 w-4 text-accent" aria-hidden="true" />
                    {panel.title}
                  </span>
                  <EvidenceStatus status={panel.evidenceStatus} />
                </div>

                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className={cn('whitespace-nowrap text-2xl font-semibold tabular-nums xl:text-3xl', panel.toneClass)}>
                    {panel.value}
                  </p>
                  <span className="shrink-0 rounded bg-background px-2 py-0.5 text-[11px] font-medium text-muted">
                    {panel.officialFact}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-muted">{panel.context}</p>
              </div>

              <div className="mt-4 flex w-full items-center justify-between border-t border-border pt-3 text-xs font-medium text-accent">
                <span>{panel.cta}</span>
                <span
                  aria-hidden="true"
                  className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                >
                  →
                </span>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}
