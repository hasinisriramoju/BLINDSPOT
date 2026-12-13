import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api from '../../services/api'
import { useDecisionContext } from '../../hooks/useDecisionContext'
import type { DemandFinding } from '../../types'
import { ActionLink } from '../../components/ui/ActionLink'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { DataModeLabel } from '../../components/ui/DataModeLabel'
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
  const { context, syncFromSearchParams, buildContextLink } = useDecisionContext()
  // Contract names first (finding_id, department_id); fall back to active decision context
  const requestedFinding =
    params.get('finding_id') ?? params.get('finding') ?? context.finding_id
  const requestedDept =
    params.get('department_id') ?? params.get('dept') ?? context.department_id
  const evidenceParam = params.get('evidence_id') ?? params.get('evidence')

  const effectiveDept = requestedDept || 'D001'
  const effectiveFinding = requestedFinding || 'F001'

  const [finding, setFinding] = useState<DemandFinding | null>(null)
  const [cats, setCats] = useState<CategoriesResponse | null>(null)
  const [evidence, setEvidence] = useState<EvidenceItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [manualOpenId, setManualOpenId] = useState<string | null | undefined>(
    undefined
  )

  const openId = manualOpenId !== undefined ? manualOpenId : evidenceParam

  useEffect(() => {
    syncFromSearchParams(params)
  }, [params, syncFromSearchParams])

  useEffect(() => {
    let active = true
    Promise.all([
      api.get<DemandFinding[]>('/demand/findings', {
        params: { department_id: effectiveDept },
      }),
      api.get<CategoriesResponse>('/demand/categories', {
        params: { department_id: effectiveDept },
      }),
      api.get<EvidenceItem[]>('/evidence'),
    ])
      .then(([f, c, e]) => {
        if (!active) return
        setFinding(f.data[0] ?? null)
        setCats(c.data)
        setEvidence(e.data)
        setError(null)
      })
      .catch(() => {
        if (active) {
          setError('The demand data could not be loaded. Is the backend running?')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [effectiveDept])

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

  const invalidFindingRequested =
    Boolean(requestedFinding) &&
    !['F001', 'F002', 'F003'].includes(effectiveFinding)

  if (error || !cats) {
    return (
      <div>
        <PageHeader
          title="Invisible Demand Intelligence"
          description="Discover overlooked student needs."
        />
        <Card>
          <p role="alert" className="text-sm text-danger">
            {error ??
              'No demand categories are available yet for this selection.'}
          </p>
        </Card>
      </div>
    )
  }

  // Honest explanation when an unsupported department or invalid finding ID is requested
  if (!finding || invalidFindingRequested) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Invisible Demand Intelligence"
          description="Separating what is confirmed, what is possible, what students told us, and what we cannot know."
        />
        <Card role="status" className="space-y-2 border-amber-300 bg-amber-50">
          <div className="flex flex-wrap gap-2">
            <Badge variant="warning">Honest Limitation</Badge>
            <Badge variant="neutral">Context: {effectiveDept}</Badge>
          </div>
          <h2 className="text-base font-semibold">
            {invalidFindingRequested
              ? `Finding ${effectiveFinding} does not exist in validated institutional records.`
              : `No validated demand-intelligence finding exists for ${effectiveDept}.`}
          </h2>
          <p className="text-sm text-muted">
            Detailed demand records (booking attempts, referrals, and anonymous barrier reports) are currently available for Counselling Services (D001) only. Any available departmental survey aggregates are shown below without substituting D001 records.
          </p>
          <div className="pt-1">
            <ActionLink to={buildContextLink('/human-effort', { department_id: effectiveDept })} variant="button">
              Inspect Operational Effort ({effectiveDept})
            </ActionLink>
          </div>
        </Card>

        <FeedbackSummarySection departmentId={effectiveDept} />
        <AccessMetricsSection departmentId={effectiveDept} />
      </div>
    )
  }

  const c = cats.categories
  const self = c.self_reported_needs
  const deptEvidence = evidence.filter(
    (item) => item.department_id === effectiveDept || finding.evidence_ids.includes(item.evidence_id)
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hidden Student Needs"
        description="Separating confirmed access barriers, possible friction, voluntary feedback, and what remains unknown."
        badge={<DataModeLabel mode="synthetic" />}
        actions={
          <ActionLink
            to={buildContextLink('/human-effort', {
              finding_id: effectiveFinding,
              department_id: finding.department_id,
              evidence_ids: finding.evidence_ids.join(','),
            })}
            variant="button"
          >
            Continue to Staff Workload
          </ActionLink>
        }
      />

      <Card
        className={`space-y-3 ${
          requestedFinding === finding.finding_id ? 'ring-2 ring-accent' : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="neutral">{finding.department_id} Counselling</Badge>
            <Badge variant="neutral">{effectiveFinding}</Badge>
          </div>
          <Badge variant={CONFIDENCE_VARIANT[finding.confidence]}>
            Confidence: {finding.confidence}
          </Badge>
        </div>
        <h2 className="text-lg font-semibold text-foreground">
          {c.confirmed_unmet_requests} booking attempts failed due to zero slots, alongside {c.possible_access_friction} other abandoned attempts and {finding.anonymous_reports} voluntary barrier reports.
        </h2>
        <p className="text-sm text-muted">
          Based on {finding.visible_referrals} referral events (10 Nov – 9 Dec 2026). Operational attempts and voluntary reports measure different signals and are never combined into a single headcount.
        </p>
        {cats.confidence_reasons.length > 0 && (
          <details className="text-xs text-muted">
            <summary className="cursor-pointer font-medium text-foreground">
              Why confidence is {finding.confidence} ({cats.confidence_reasons.length} note{cats.confidence_reasons.length === 1 ? '' : 's'})
            </summary>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {cats.confidence_reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </details>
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

      {cats.live_submissions.total === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-xs text-muted">
          <span>
            <strong className="text-foreground">Live feedback form:</strong> 0 new submissions since the reporting window.
          </span>
          <ActionLink to="/listening">Open Anonymous Listening</ActionLink>
        </div>
      ) : (
        <Card className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="neutral">Self-reported</Badge>
            <Badge variant="neutral">Live from the feedback form</Badge>
          </div>
          <h3 className="text-sm font-medium">
            New responses since the reporting window
          </h3>
          <p className="text-2xl font-semibold tracking-tight tabular-nums">
            {cats.live_submissions.total !== null
              ? cats.live_submissions.total
              : 'Hidden (<10 privacy safeguard)'}
          </p>
          <p className="text-xs text-muted">
            The category breakdown (and small totals when groups are hidden) is suppressed until groups reach at least 10 responses. These are voluntary and are never added to booking counts.
          </p>
        </Card>
      )}

      <AccessMetricsSection departmentId={effectiveDept} />

      <details className="rounded-xl border border-border bg-surface p-5">
        <summary className="cursor-pointer text-sm font-semibold text-foreground">
          Student Feedback Themes &amp; Reported Barriers
        </summary>
        <div className="mt-4">
          <FeedbackSummarySection departmentId={effectiveDept} />
        </div>
      </details>

      <details
        open={Boolean(evidenceParam || manualOpenId !== undefined)}
        className="rounded-xl border border-border bg-surface p-5"
      >
        <summary className="cursor-pointer text-sm font-semibold text-foreground">
          Supporting Evidence &amp; Source Reliability ({deptEvidence.length})
        </summary>
        <p className="mt-1 mb-3 text-xs text-muted">
          Select a row to inspect source reliability, assumptions, conflicts, and limitations.
        </p>
        <div className="space-y-2">
          {deptEvidence.map((item) => {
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
                  onClick={() => setManualOpenId(open ? null : item.evidence_id)}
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
      </details>
    </div>
  )
}