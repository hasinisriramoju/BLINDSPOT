import { useEffect, useState } from 'react'
import api from '../../services/api'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'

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
    responses: number
    response_rate_pct: number | null
    reported_unmet_need: number
    unmet_share_of_respondents_pct: number | null
  } | null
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

export default function AccessMetricsSection() {
  const [data, setData] = useState<AccessMetrics | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    api
      .get<AccessMetrics>('/demand/access-metrics')
      .then((res) => setData(res.data))
      .catch(() => setFailed(true))
  }, [])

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
                {data.survey.responses} of {data.survey.invited} invited students
                responded. Among respondents,{' '}
                {fmt(data.survey.unmet_share_of_respondents_pct)} (
                {data.survey.reported_unmet_need}) reported an unmet need. The{' '}
                {data.survey.invited - data.survey.responses} who did not respond
                are unknown, not assumed to need help.
              </p>
            </>
          ) : (
            <p className="text-sm text-muted">No survey data.</p>
          )}
        </Card>
      </div>

      <Card className="space-y-3">
        <h3 className="text-sm font-medium">
          Why attempts were abandoned ({data.abandoned})
        </h3>
        <ul className="space-y-1 text-sm">
          {Object.entries(data.abandoned_by_barrier).map(([key, count]) => (
            <li key={key} className="flex justify-between">
              <span>{BARRIER_LABEL[key] ?? key}</span>
              <span className="font-medium">{count}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted">
          Only some abandoned attempts have a recorded reason. The rest stay
          visible as "Reason not recorded" instead of being guessed.
        </p>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        {data.not_available.map((item) => (
          <Card key={item.metric} className="space-y-2">
            <Badge variant="neutral">Not available</Badge>
            <h3 className="text-sm font-medium">{item.metric}</h3>
            <p className="text-xs text-muted">{item.reason}</p>
          </Card>
        ))}
      </div>
    </section>
  )
}