import { Search } from 'lucide-react'
import { Button, Card, EvidenceStatus, PriorityIndicator } from '@/components/ui'
import type { Finding } from '@/types'
import { formatProblemLabel } from '@/modules/dashboard/utils/formatters'

interface GuidedAttentionCardProps {
  findings: Finding[]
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
  onInspectFinding,
  onViewAllFindings,
}: GuidedAttentionCardProps) {
  const primary = selectPrimaryFinding(findings)

  if (!primary) {
    return (
      <Card className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            Primary Attention
          </p>
          <p className="mt-1 text-sm font-medium text-foreground">
            No institutional findings currently require immediate attention for this window.
          </p>
        </div>
        <Button variant="secondary" onClick={onViewAllFindings}>
          See all findings
        </Button>
      </Card>
    )
  }

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-accent">
            Primary Institutional Finding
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

      <div className="space-y-1.5">
        <h2 className="text-lg font-semibold text-foreground">{primary.title}</h2>
        <p className="text-sm leading-relaxed text-muted">{primary.description}</p>
        {primary.investigation?.recommended_action && (
          <p className="text-xs text-foreground">
            <strong>Suggested next step:</strong>{' '}
            {primary.investigation.recommended_action}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => onInspectFinding(primary.id)}>
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            View supporting evidence
          </Button>
          <Button variant="secondary" onClick={onViewAllFindings}>
            See all findings ({findings.length})
          </Button>
        </div>
        <span className="text-xs text-muted">
          Affected: {primary.affected_department_ids.join(', ')}
        </span>
      </div>
    </Card>
  )
}
