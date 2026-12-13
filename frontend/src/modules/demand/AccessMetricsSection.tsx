import { useEffect, useState } from 'react'
import api from '../../services/api'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'

interface Coverage {
  cohort_reporting_need: number
  requested_support: number
  received_support: number
  reported_unmet_need: number
  did_not_request: number
  tsc_pct: number | null
  udr_pct: number | null
  udm_pct: number | null
  cohort_note: string
}

interface AccessMetrics {
  department_id: string
  period_start: string
  period_end: string
  booking_attempts: number
  booked: number
  abandoned: number
  pending: number
  booking_completion_rate_pct: number | null
  abandonment_rate_pct: number | null
  abandoned_by_barrier: Record<string, number>
  survey: {
    invited: number
    responses: number | null
    response_rate_pct: number | null
    reported_unmet_need: number | null
    unmet_share_of_respondents_pct: number | null
    suppressed?: boolean
  } | null
  coverage: Coverage | null
  not_available: { metric: string; reason: string }[]
  synthetic: boolean
}

const BARRIER_LABEL: Record<string, string> = {
  no_slots: 'No slots available',
  long_wait: 'Wait too long',
  unclear_process: 'Unclear process',
  not_recorded: 'Reason not recorded',
}

function fmt(value: number | null) {
  return value === null ? 'N/A' : `${value}%`
}

export default function AccessMetricsSection({
  departmentId = 'D001',
}: {
  departmentId?: string
}) {
  const [data, setData] = useState<AccessMetrics | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    api
      .get<AccessMetrics>('/demand/access-metrics', {
        params: { department_id: departmentId },
      })
      .then((res) => {
        if (active) {
          setData(res.data)
          setFailed(false)
        }
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [departmentId])

  if (failed) {
    return (
      <Card>
        <p role="alert" className="text-sm text-danger">
          Access metrics could not be loaded.
        </p>
      </Card>
    )
  }

  if (!data) {
    return <p className="text-sm text-muted">Loading access metrics…</p>
  }

  const cov = data.coverage

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-sm font-semibold">Access metrics</h2>
        <p className="text-xs text-muted">
          Calculated from raw booking records and survey totals for{' '}
          {data.department_id}, {data.period_start} to {data.period_end}.
          Synthetic data.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="space-y-2">
          <Badge variant="success">Observed</Badge>
          <h3 className="text-sm font-medium">Booking completion</h3>
          <p className="text-3xl font-semibold tracking-tight">
            {fmt(data.booking_completion_rate_pct)}
          </p>
          <p className="text-xs text-muted">
            {data.booked} of {data.booking_attempts} attempts ended in a booking.{' '}
            {data.pending} are still pending and counted as neither success nor
            failure.
          </p>
        </Card>

        <Card className="space-y-2">
          <Badge variant="warning">Observed</Badge>
          <h3 className="text-sm font-medium">Abandonment</h3>
          <p className="text-3xl font-semibold tracking-tight">
            {fmt(data.abandonment_rate_pct)}
          </p>
          <p className="text-xs text-muted">
            {data.abandoned} of {data.booking_attempts} attempts were abandoned.
            Attempts, not unique students.
          </p>
        </Card>

        <Card className="space-y-2">
          <Badge variant="neutral">Self-reported</Badge>
          <h3 className="text-sm font-medium">Survey reach</h3>
          {data.survey ? (
            <>
              <p className="text-3xl font-semibold tracking-tight">
                {fmt(data.survey.response_rate_pct)}
              </p>
              <p className="text-xs text-muted">
                {data.survey.responses !== null
                  ? `${data.survey.responses} of ${data.survey.invited} invited students responded. The ${data.survey.invited - data.survey.responses} who did not respond are unknown, not assumed to need help.`
                  : 'Response count suppressed (<10 privacy threshold). Non-respondents remain unknown.'}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted">No survey data.</p>
          )}
        </Card>
      </div>

      <Card className="space-y-3">
        <details className="text-xs text-muted">
          <summary className="cursor-pointer font-medium text-foreground">
            See breakdown of reasons why attempts were abandoned ({data.abandoned})
          </summary>
          <ul className="mt-2.5 space-y-1 text-sm text-foreground">
            {Object.entries(data.abandoned_by_barrier).map(([key, count]) => (
              <li key={key} className="flex justify-between">
                <span>{BARRIER_LABEL[key] ?? key}</span>
                <span className="font-medium tabular-nums">{count}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">
            Only some abandoned attempts have a recorded reason. The rest stay visible as &ldquo;Reason not recorded&rdquo; instead of being guessed.
          </p>
        </details>
      </Card>

      <div>
        <h3 className="text-sm font-semibold">Voluntary Survey Access Breakdown (n={cov ? cov.cohort_reporting_need : 'N/A'})</h3>
        {cov && (
          <p className="text-xs text-muted">
            Among the {cov.cohort_reporting_need} respondents who reported needing support. Voluntary sample only—never generalized to non-respondents.
          </p>
        )}
      </div>

      {cov ? (
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="space-y-2">
            <Badge variant="neutral">Self-reported</Badge>
            <h3 className="text-sm font-medium">Share Receiving Support</h3>
            <p className="text-3xl font-semibold tracking-tight tabular-nums">
              {fmt(cov.tsc_pct)}
            </p>
            <p className="text-xs text-muted">
              True Service Coverage (TSC): {cov.received_support} of {cov.cohort_reporting_need} respondents who needed help say they received it.
            </p>
          </Card>

          <Card className="space-y-2">
            <Badge variant="neutral">Self-reported</Badge>
            <h3 className="text-sm font-medium">Did Not Formally Request Help</h3>
            <p className="text-3xl font-semibold tracking-tight tabular-nums">
              {fmt(cov.udr_pct)}
            </p>
            <p className="text-xs text-muted">
              Unreported Demand Rate (UDR): {cov.did_not_request} of {cov.cohort_reporting_need} needing help did not submit a request ({cov.requested_support} did).
            </p>
          </Card>

          <Card className="space-y-2">
            <Badge variant="neutral">Self-reported</Badge>
            <h3 className="text-sm font-medium">Reported Unmet Need</h3>
            <p className="text-3xl font-semibold tracking-tight tabular-nums">
              {fmt(cov.udm_pct)}
            </p>
            <p className="text-xs text-muted">
              Unmet Demand Metric (UDM): {cov.reported_unmet_need} of {cov.cohort_reporting_need} report their need was not adequately met.
            </p>
          </Card>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {data.not_available.map((item) => (
            <Card key={item.metric} className="space-y-2">
              <Badge variant="neutral">Not available</Badge>
              <h3 className="text-sm font-medium">{item.metric}</h3>
              <p className="text-xs text-muted">{item.reason}</p>
            </Card>
          ))}
        </div>
      )}
    </section>
  )
}