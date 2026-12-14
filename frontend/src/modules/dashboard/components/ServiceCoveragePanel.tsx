import {
  ActionLink,
  Card,
  EvidenceStatus,
  InsufficientEvidenceState,
  MetricExplanation,
} from '@/components/ui'
import type { DashboardResponse } from '@/types'
import { formatMetricValue } from '@/modules/dashboard/utils/formatters'

interface ServiceCoveragePanelProps {
  data: DashboardResponse
}

export function ServiceCoveragePanel({ data }: ServiceCoveragePanelProps) {
  const { demand_summary, reporting_period, module_availability } = data
  const sampleSize = demand_summary.survey_sample_size
  const invited = demand_summary.survey_invited
  const unmet = demand_summary.survey_reported_unmet_need
  const respRate = demand_summary.survey_response_rate_percent

  const hasSurveyData = sampleSize !== null && sampleSize > 0
  const respPct =
    hasSurveyData && invited && invited > 0
      ? Math.min(100, Math.round((sampleSize / invited) * 100))
      : 0
  const unmetPct =
    hasSurveyData && unmet !== null && unmet !== undefined
      ? Math.min(100, Math.round((unmet / sampleSize) * 100))
      : 0

  return (
    <Card className="flex flex-col justify-between gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold text-foreground">
              Voluntary Survey Coverage
            </h3>
            <EvidenceStatus status={hasSurveyData ? 'estimated' : 'unknown'} />
          </div>
          <p className="mt-0.5 text-xs text-muted">
            Separate voluntary cohort ({reporting_period.start_date} to{' '}
            {reporting_period.end_date}). Never combined with active queue counts.
          </p>
        </div>
        <ActionLink to="/demand">Coverage Details</ActionLink>
      </div>

      {!hasSurveyData ? (
        <InsufficientEvidenceState
          compact
          title="Survey coverage unavailable"
          description="Zero voluntary survey responses are available for this selection. Operational demand metrics continue to function independently."
        />
      ) : (
        <div className="space-y-4">
          <div className="space-y-2.5 text-xs">
            <div>
              <div className="mb-1 flex justify-between">
                <span className="text-muted">Invited cohort</span>
                <span className="font-semibold tabular-nums">
                  {formatMetricValue(invited, ' students')}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100">
                <div className="h-full w-full rounded-full bg-primary/70" />
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between">
                <span className="text-muted">Survey responses ({respRate ?? 'N/A'}%)</span>
                <span className="font-semibold tabular-nums">{sampleSize} responses</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${respPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between">
                <span className="text-muted">Reported unmet need within respondents</span>
                <span className="font-semibold text-warning tabular-nums">
                  {formatMetricValue(unmet, ' respondents')}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-warning"
                  style={{ width: `${unmetPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 rounded-xl border border-border bg-background/60 p-3 text-xs sm:grid-cols-3">
            <div>
              <p className="text-[11px] text-muted">True Service Coverage</p>
              <p className="mt-0.5 font-semibold tabular-nums">
                {demand_summary.survey_tsc_percent !== null
                  ? `${demand_summary.survey_tsc_percent}%`
                  : 'Awaiting data'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted">Unreported Demand Rate</p>
              <p className="mt-0.5 font-semibold tabular-nums">
                {demand_summary.survey_udr_percent !== null
                  ? `${demand_summary.survey_udr_percent}%`
                  : 'Awaiting data'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted">Unmet Demand Rate</p>
              <p className="mt-0.5 font-semibold tabular-nums">
                {demand_summary.survey_udm_percent !== null
                  ? `${demand_summary.survey_udm_percent}%`
                  : 'Awaiting data'}
              </p>
            </div>
          </div>

          <MetricExplanation
            title="How survey coverage is interpreted"
            explanation={
              module_availability.demand_module
                ? 'True Service Coverage measures the share of students reporting a support need who received adequate support within this surveyed cohort.'
                : 'Detailed cohort coverage metrics will appear once the Student Demand service is connected. Nonrespondents remain Unknown.'
            }
          />
        </div>
      )}
    </Card>
  )
}
