import { useState } from 'react'
import { ChevronDown, ChevronUp, Compass, HelpCircle, Search } from 'lucide-react'
import { Button, Card, EvidenceStatus, PriorityIndicator } from '@/components/ui'
import type { Finding } from '@/types'
import { formatProblemLabel } from '@/modules/dashboard/utils/formatters'

interface GuidedAttentionCardProps {
  findings: Finding[]
  hasSavedJourney?: boolean
  onStartDecisionMode: (findingId: string) => void
  onInspectFinding: (findingId: string) => void
  onViewAllFindings: () => void
}

function selectPrimaryFinding(findings: Finding[]): Finding | null {
  if (findings.length === 0) return null
  const priorityOrder = { high: 0, medium: 1, low: 2 } as const
  const sorted = [...findings].sort(
    (a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]
  )
  return sorted[0] ?? null
}

export function GuidedAttentionCard({
  findings,
  hasSavedJourney = false,
  onStartDecisionMode,
  onInspectFinding,
  onViewAllFindings,
}: GuidedAttentionCardProps) {
  const [showReason, setShowReason] = useState(false)
  const primary = selectPrimaryFinding(findings)

  if (!primary) {
    return (
      <Card className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            Here&apos;s what needs your attention
          </p>
          <p className="mt-1 text-sm font-medium text-foreground">
            No urgent institutional findings require immediate action for this reporting window.
          </p>
        </div>
        <Button variant="secondary" onClick={onViewAllFindings}>
          See all findings
        </Button>
      </Card>
    )
  }

  const keyMetrics = Object.entries(primary.metrics)
    .filter(([, val]) => val !== null && val !== undefined)
    .slice(0, 3)

  return (
    <Card className="border-l-4 border-l-accent space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-accent">
            Here&apos;s what needs your attention
          </span>
          <span className="text-xs text-muted">·</span>
          <span className="text-xs text-muted">
            {formatProblemLabel(primary.problem_type)}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <EvidenceStatus
            status={primary.evidence_status}
            confidence={primary.confidence}
          />
          <PriorityIndicator priority={primary.priority} />
        </div>
      </div>

      <div className="space-y-2">
        <h2 className="text-xl font-semibold text-foreground">{primary.title}</h2>
        <p className="text-sm leading-relaxed text-muted">{primary.description}</p>
      </div>

      {keyMetrics.length > 0 && (
        <div className="flex flex-wrap gap-6 rounded-xl border border-border bg-background/50 px-4 py-3 text-xs">
          {keyMetrics.map(([key, val]) => (
            <div key={key}>
              <p className="capitalize text-muted">{key.replaceAll('_', ' ')}</p>
              <p className="mt-0.5 text-base font-semibold text-foreground tabular-nums">
                {val}
              </p>
            </div>
          ))}
        </div>
      )}

      {showReason && (
        <div className="rounded-lg border border-border bg-background/60 px-4 py-3 text-xs space-y-1">
          <p className="font-semibold text-foreground">Why am I seeing this?</p>
          <p className="leading-relaxed text-muted">
            {primary.why_attention_needed ||
              primary.investigation?.recommended_action ||
              'Selected because this unresolved finding combines high operational impact with observed supporting evidence.'}
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Button onClick={() => onStartDecisionMode(primary.id)}>
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            {hasSavedJourney ? 'Start new investigation' : 'Investigate this issue'}
          </Button>

          <button
            type="button"
            aria-expanded={showReason}
            onClick={() => setShowReason((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-background hover:text-foreground"
          >
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Why am I seeing this?</span>
            {showReason ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onInspectFinding(primary.id)}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-background hover:text-foreground"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span>View supporting evidence</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onViewAllFindings}
          className="text-xs font-medium text-accent hover:underline"
        >
          See all findings ({findings.length}) →
        </button>
      </div>
    </Card>
  )
}
