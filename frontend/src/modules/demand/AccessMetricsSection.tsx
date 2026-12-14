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
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">Access &amp; Survey Coverage</h2>
        <span className="text-xs text-muted">
          {data.department_id} · {data.period_start} to {data.period_end}
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="space-y-2">
          <div className="flex items-center justify-between">
            <Badge variant="success">Observed</Badge>
            <span className="text-xs text-muted tabular-nums">
              {data.booked}/{data.booking_attempts} ({data.pending} pending)
            </span>
          </div>
          <h3 className="text-sm font-medium">Booking completion</h3>
          <p className="text-3xl font-semibold tracking-tight tabular-nums">
            {fmt(data.booking_completion_rate_pct)}
          </p>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-accent"
              style={{ width: `${data.booking_completion_rate_pct ?? 0}%` }}
            />
          </div>
        </Card>

        <Card className="space-y-2">
          <div className="flex items-center justify-between">
            <Badge variant="warning">Observed</Badge>
            <span className="text-xs text-muted tabular-nums">
              {data.abandoned}/{data.booking_attempts} attempts
            </span>
          </div>
          <h3 className="text-sm font-medium">Abandonment</h3>
          <p className="text-3xl font-semibold tracking-tight tabular-nums">
            {fmt(data.abandonment_rate_pct)}
          </p>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-warning"
              style={{ width: `${data.abandonment_rate_pct ?? 0}%` }}
            />
          </div>
        </Card>

        <Card className="space-y-2">
          <div className="flex items-center justify-between">
            <Badge variant="neutral">Self-reported</Badge>
            {data.survey && (
              <span className="text-xs text-muted tabular-nums">
                {data.survey.responses !== null
                  ? `${data.survey.responses}/${data.survey.invited} invited`
                  : 'Suppressed (<10)'}
              </span>
            )}
          </div>
          <h3 className="text-sm font-medium">Survey reach</h3>
          {data.survey ? (
            <>
              <p className="text-3xl font-semibold tracking-tight tabular-nums">
                {fmt(data.survey.response_rate_pct)}
              </p>
              <p className="text-xs text-muted">Non-respondents remain Unknown.</p>
            </>
          ) : (
            <p className="text-sm text-muted">No survey data.</p>
          )}
        </Card>
      </div>

      {cov ? (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">
                Voluntary Survey Cohort (n={cov.cohort_reporting_need} needing support)
              </h3>
              <p className="text-xs text-muted">
                Respondents only—never extrapolated to non-respondents.
              </p>
            </div>
            <Badge variant="neutral">Self-reported</Badge>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-1.5 rounded-lg border border-border bg-background/50 p-3.5">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-medium text-foreground">Received support (TSC)</span>
                <span className="font-semibold text-accent tabular-nums">
                  {cov.received_support}/{cov.cohort_reporting_need} ({fmt(cov.tsc_pct)})
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div className="h-full bg-accent" style={{ width: `${cov.tsc_pct ?? 0}%` }} />
              </div>
            </div>

            <div className="space-y-1.5 rounded-lg border border-border bg-background/50 p-3.5">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-medium text-foreground">Did not request (UDR)</span>
                <span className="font-semibold text-warning tabular-nums">
                  {cov.did_not_request}/{cov.cohort_reporting_need} ({fmt(cov.udr_pct)})
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div className="h-full bg-warning" style={{ width: `${cov.udr_pct ?? 0}%` }} />
              </div>
            </div>

            <div className="space-y-1.5 rounded-lg border border-border bg-background/50 p-3.5">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-medium text-foreground">Reported unmet need (UDM)</span>
                <span className="font-semibold text-danger tabular-nums">
                  {cov.reported_unmet_need}/{cov.cohort_reporting_need} ({fmt(cov.udm_pct)})
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div className="h-full bg-danger" style={{ width: `${cov.udm_pct ?? 0}%` }} />
              </div>
            </div>
          </div>

          <details className="border-t border-border pt-3 text-xs text-muted">
            <summary className="cursor-pointer font-medium text-foreground">
              Abandonment barrier breakdown ({data.abandoned}) &amp; coverage formulas
            </summary>
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              <ul className="space-y-1 text-foreground">
                {Object.entries(data.abandoned_by_barrier).map(([key, count]) => (
                  <li key={key} className="flex justify-between">
                    <span>{BARRIER_LABEL[key] ?? key}</span>
                    <span className="font-medium tabular-nums">{count}</span>
                  </li>
                ))}
              </ul>
              <ul className="list-disc space-y-1 pl-4">
                <li><strong>TSC:</strong> received ÷ cohort reporting need ({cov.received_support}/{cov.cohort_reporting_need}).</li>
                <li><strong>UDR:</strong> did not formally request ÷ cohort reporting need ({cov.requested_support} requested).</li>
                <li><strong>UDM:</strong> unmet need ÷ cohort reporting need. Attempts count events, not unique students.</li>
              </ul>
            </div>
          </details>
        </Card>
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