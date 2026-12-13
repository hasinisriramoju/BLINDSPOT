import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api from '../../services/api'
import type { DemandFinding } from '../../types'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { PageHeader } from '../../components/ui/PageHeader'
import type { CategoriesResponse, EvidenceItem } from './types'
import AccessMetricsSection from './AccessMetricsSection'
import FeedbackSummarySection from './FeedbackSummarySection'

const STATUS_LABEL: Record<EvidenceItem['status'], string> = {
  ok: 'Usable',
  duplicate: 'Duplicate (excluded)',
  conflict: 'Conflict flagged',
  low_coverage: 'Low coverage',
}

const STATUS_VARIANT: Record<
  EvidenceItem['status'],
  'neutral' | 'success' | 'warning' | 'danger'
> = {
  ok: 'success',
  duplicate: 'neutral',
  conflict: 'danger',
  low_coverage: 'warning',
}

const CONFIDENCE_VARIANT = {
  high: 'success',
  moderate: 'warning',
  low: 'danger',
} as const

function CategoryCard(props: {
  title: string
  tag: string
  tagVariant: 'neutral' | 'success' | 'warning' | 'danger'
  value: string
  detail: string
}) {
  return (
    <Card className="space-y-2">
      <Badge variant={props.tagVariant}>{props.tag}</Badge>
      <h3 className="text-sm font-medium">{props.title}</h3>
      <p className="text-3xl font-semibold tracking-tight">{props.value}</p>
      <p className="text-xs text-muted">{props.detail}</p>
    </Card>
  )
}

export default function DemandPage() {
  const [params] = useSearchParams()
  // Contract names first (finding_id, department_id); old names still work
  const requestedFinding = params.get('finding_id') ?? params.get('finding')
  const requestedDept = params.get('department_id') ?? params.get('dept')
  const evidenceParam = params.get('evidence_id') ?? params.get('evidence')

  const [finding, setFinding] = useState<DemandFinding | null>(null)
  const [cats, setCats] = useState<CategoriesResponse | null>(null)
  const [evidence, setEvidence] = useState<EvidenceItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(evidenceParam)

  useEffect(() => {
    Promise.all([
      api.get<DemandFinding[]>('/demand/findings'),
      api.get<CategoriesResponse>('/demand/categories'),
      api.get<EvidenceItem[]>('/evidence'),
    ])
      .then(([f, c, e]) => {
        setFinding(f.data[0] ?? null)
        setCats(c.data)
        setEvidence(e.data)
      })
      .catch(() =>
        setError('The demand data could not be loaded. Is the backend running?')
      )
      .finally(() => setLoading(false))
  }, [])

  // Keep the open evidence row in sync if the address changes
  useEffect(() => {
    if (evidenceParam) setOpenId(evidenceParam)
  }, [evidenceParam])

  // Scroll to the requested evidence row once the data has loaded
  useEffect(() => {
    if (!loading && evidenceParam) {
      document
        .getElementById(`evidence-${evidenceParam}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [loading, evidenceParam])

  if (loading) {
    return (
      <div>
        <PageHeader
          title="Invisible Demand Intelligence"
          description="Discover overlooked student needs."
        />
        <p className="text-sm text-muted">Loading evidence…</p>
      </div>
    )
  }

  if (error || !finding || !cats) {
    return (
      <div>
        <PageHeader
          title="Invisible Demand Intelligence"
          description="Discover overlooked student needs."
        />
        <Card>
          <p role="alert" className="text-sm text-danger">
            {error ??
              'No findings are available yet. There is not enough evidence to report.'}
          </p>
        </Card>
      </div>
    )
  }

  const c = cats.categories
  const self = c.self_reported_needs
  const findingMismatch =
    requestedFinding !== null && requestedFinding !== finding.finding_id
  const deptMismatch =
    requestedDept !== null && requestedDept !== finding.department_id

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invisible Demand Intelligence"
        description="Separating what is confirmed, what is possible, what students told us, and what we cannot know."
      />

      {(findingMismatch || deptMismatch) && (
        <Card role="status" className="border-amber-300 bg-amber-50 text-sm">
          {findingMismatch &&
            `No finding with ID ${requestedFinding} exists yet. `}
          {deptMismatch &&
            `There is no demand analysis for ${requestedDept} yet. `}
          Showing the available finding {finding.finding_id} for{' '}
          {finding.department_id} instead.
        </Card>
      )}

      <Card
        className={`space-y-3 ${
          requestedFinding === finding.finding_id ? 'ring-2 ring-accent' : ''
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="neutral">{finding.finding_id}</Badge>
          <Badge variant="neutral">{finding.department_id}</Badge>
          <Badge variant="neutral">Synthetic demo data</Badge>
          <Badge variant={CONFIDENCE_VARIANT[finding.confidence]}>
            Confidence: {finding.confidence}
          </Badge>
        </div>
        <h2 className="text-lg font-semibold">{finding.title}</h2>
        <p className="text-sm text-muted">
          {finding.visible_referrals} referral events, {finding.abandoned_attempts}{' '}
          abandoned booking attempts and {finding.anonymous_reports} anonymous
          reports were recorded in the reporting window (10 Nov to 9 Dec 2026).
          These are different units and must not be added together or read as
          unique students.
        </p>
        {cats.confidence_reasons.length > 0 && (
          <ul className="list-disc space-y-1 pl-5 text-xs text-muted">
            {cats.confidence_reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        )}
      </Card>

      <section>
        <h2 className="mb-3 text-sm font-semibold">Four kinds of demand</h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <CategoryCard
            title="Confirmed unmet requests"
            tag="Observed"
            tagVariant="danger"
            value={String(c.confirmed_unmet_requests)}
            detail="Booking attempts that were abandoned because no slot was available (our rule: barrier = no_slots)."
          />
          <CategoryCard
            title="Possible access friction"
            tag="Possible"
            tagVariant="warning"
            value={String(c.possible_access_friction)}
            detail="Other abandoned attempts. A signal worth investigating, not proof that someone needs support."
          />
          <CategoryCard
            title="Anonymous self-reported needs"
            tag="Self-reported"
            tagVariant="neutral"
            value={String(self.anonymous_reports_with_unmet_need)}
            detail={`Voluntary reports. Survey: ${self.survey_reported_unmet_need ?? 'n/a'} of ${self.survey_responses ?? 'n/a'} respondents reported an unmet need. Self-selected, not a population rate.`}
          />
          <CategoryCard
            title="Completely unknown demand"
            tag="Unknown"
            tagVariant="neutral"
            value="Unknown"
            detail="Not estimated. People who never appear in any record or survey cannot be counted, and silence is not evidence of need."
          />
        </div>
        <p className="mt-3 text-xs text-muted">
          {c.confirmed_unmet_requests} + {c.possible_access_friction} ={' '}
          {finding.abandoned_attempts} abandoned attempts, split by a proposed
          rule. The self-reported figures come from a separate voluntary sample
          and are never added to the booking counts.
        </p>
      </section>

      <Card className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="neutral">Self-reported</Badge>
          <Badge variant="neutral">Live from the feedback form</Badge>
        </div>
        <h3 className="text-sm font-medium">
          New responses since the reporting window
        </h3>
        <p className="text-3xl font-semibold tracking-tight">
          {cats.live_submissions.total !== null
            ? cats.live_submissions.total
            : 'Hidden (<10 privacy safeguard)'}
        </p>
        <p className="text-xs text-muted">
          {cats.live_submissions.total === 0
            ? 'No new responses yet. Submit one on the Anonymous Listening page and refresh this page.'
            : 'The category breakdown (and small totals when groups are hidden) is suppressed until groups reach at least 10 responses.'}
          {' '}These are voluntary, are not included in the figures above, and
          are never added to the booking counts.
        </p>
      </Card>

      <FeedbackSummarySection />

      <AccessMetricsSection />

      <section>
        <h2 className="mb-1 text-sm font-semibold">Evidence behind this finding</h2>
        <p className="mb-3 text-xs text-muted">
          Select a row to see its source, reliability, assumptions and limitations.
        </p>
        <div className="space-y-2">
          {evidence.map((item) => {
            const open = openId === item.evidence_id
            const used = finding.evidence_ids.includes(item.evidence_id)
            return (
              <Card
                key={item.evidence_id}
                id={`evidence-${item.evidence_id}`}
                className="p-0"
              >
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : item.evidence_id)}
                  className="flex w-full flex-wrap items-center gap-2 px-5 py-3 text-left"
                >
                  <span className="text-sm font-medium">{item.evidence_id}</span>
                  <span className="text-sm text-muted">
                    {item.metric.replace(/_/g, ' ')}:{' '}
                    {item.value === null
                      ? 'hidden (small group)'
                      : `${item.value} ${item.unit}`}
                  </span>
                  <Badge variant={STATUS_VARIANT[item.status]}>
                    {STATUS_LABEL[item.status]}
                  </Badge>
                  {used && (
                    <Badge variant="neutral">Used in {finding.finding_id}</Badge>
                  )}
                  <span className="ml-auto text-xs text-muted">
                    {open ? 'Hide' : 'Details'}
                  </span>
                </button>
                {open && (
                  <dl className="space-y-2 border-t border-border px-5 py-4 text-sm">
                    {item.suppressed && (
                      <p className="text-xs text-warning">
                        {item.suppression_note}
                      </p>
                    )}
                    <div>
                      <dt className="font-medium">Source</dt>
                      <dd className="text-muted">
                        {item.source.replace(/_/g, ' ')} · {item.department_id} ·{' '}
                        {item.period_start} to {item.period_end}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium">Reliability</dt>
                      <dd className="text-muted">
                        {item.reliability ?? 'Not assessed'}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium">Assumptions</dt>
                      <dd className="text-muted">
                        {item.assumptions ?? 'None stated'}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium">Limitations</dt>
                      <dd className="text-muted">
                        {item.limitations ?? 'None stated'}
                      </dd>
                    </div>
                  </dl>
                )}
              </Card>
            )
          })}
        </div>
      </section>
    </div>
  )
}