import { useEffect, useState } from 'react'
import api from '../../services/api'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'

interface Summary {
  department_id: string
  period_start: string
  period_end: string
  min_group_size: number
  window: {
    total: number | null
    total_suppressed?: boolean
    categories: { category: string; count: number; share_pct: number | null }[]
    hidden_groups: number
  }
  live: {
    total: number | null
    total_suppressed?: boolean
    categories: { category: string; count: number }[]
    hidden_groups: number
  }
  limitations: string[]
}

const LABEL: Record<string, string> = {
  access_barrier: 'Difficulty getting an appointment',
  schedule: "Appointment times didn't suit",
  privacy: 'Privacy or confidentiality concern',
}

export default function FeedbackSummarySection({
  departmentId = 'D001',
}: {
  departmentId?: string
}) {
  const [data, setData] = useState<Summary | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    api
      .get<Summary>('/demand/feedback-summary', {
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
          Feedback summary could not be loaded.
        </p>
      </Card>
    )
  }
  if (!data) {
    return <p className="text-sm text-muted">Loading feedback summary…</p>
  }

  const max = Math.max(1, ...data.window.categories.map((c) => c.count))

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold">What students reported</h2>
        <p className="text-xs text-muted">
          Anonymous reports for {data.department_id}, {data.period_start} to{' '}
          {data.period_end}. Groups with fewer than {data.min_group_size}{' '}
          responses are hidden to protect anonymity.
        </p>
      </div>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="neutral">Self-reported</Badge>
          <Badge variant="neutral">Synthetic demo data</Badge>
        </div>

        {data.window.total === 0 ? (
          <p className="text-sm text-muted">
            No anonymous reports in this period. There is not enough evidence to
            show a breakdown.
          </p>
        ) : (
          <>
            <p className="text-sm">
              <span className="text-2xl font-semibold">
                {data.window.total !== null ? data.window.total : 'Hidden'}
              </span>{' '}
              reports in the reporting window
            </p>
            <ul className="space-y-3">
              {data.window.categories.map((c) => (
                <li key={c.category}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{LABEL[c.category] ?? c.category}</span>
                    <span className="font-medium">
                      {c.count}
                      {c.share_pct !== null ? ` (${c.share_pct}%)` : ''}
                    </span>
                  </div>
                  <div className="h-2 rounded bg-slate-100">
                    <div
                      className="h-2 rounded bg-accent"
                      style={{ width: `${(c.count / max) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
            {data.window.hidden_groups > 0 && (
              <p className="text-xs text-muted">
                {data.window.hidden_groups} group(s) hidden because they have
                fewer than {data.min_group_size} responses.
              </p>
            )}
          </>
        )}

        <div className="border-t border-border pt-3 text-xs text-muted">
          New responses from the live form:{' '}
          {data.live.total !== null ? data.live.total : 'Hidden (<10 privacy safeguard)'}.{' '}
          {data.live.total !== 0 && data.live.categories.length === 0
            ? `Their breakdown is hidden until a group reaches ${data.min_group_size} responses.`
            : ''}
        </div>

        <ul className="list-disc space-y-1 pl-5 text-xs text-muted">
          {data.limitations.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </Card>
    </section>
  )
}