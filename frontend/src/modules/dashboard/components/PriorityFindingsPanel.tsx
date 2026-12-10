import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import {
  Button,
  Card,
  EvidenceStatus,
  PriorityIndicator,
  SectionHeader,
} from '@/components/ui'
import type { EvidenceClassification, Finding, ProblemType } from '@/types'
import { formatProblemLabel } from '@/modules/dashboard/utils/formatters'

interface PriorityFindingsPanelProps {
  findings: Finding[]
  onInspectFinding: (findingId: string) => void
}

export function PriorityFindingsPanel({
  findings,
  onInspectFinding,
}: PriorityFindingsPanelProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | EvidenceClassification>('all')
  const [problemFilter, setProblemFilter] = useState<'all' | ProblemType>('all')

  const filtered = useMemo(() => {
    return findings.filter((item) => {
      if (statusFilter !== 'all' && item.evidence_status !== statusFilter) return false
      if (problemFilter !== 'all' && item.problem_type !== problemFilter) return false
      return true
    })
  }, [findings, statusFilter, problemFilter])

  return (
    <section aria-label="Priority Intelligence Findings" className="space-y-4">
      <SectionHeader
        title="Priority Intelligence Findings"
        description="Evidence-linked findings derived from aggregated operational and feedback records."
        action={
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="inline-flex items-center gap-1.5 text-muted">
              <span>Evidence:</span>
              <select
                aria-label="Filter findings by evidence status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | EvidenceClassification)
                }
                className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-foreground"
              >
                <option value="all">All statuses</option>
                <option value="observed">Observed</option>
                <option value="estimated">Estimated</option>
                <option value="possible">Possible signal</option>
                <option value="unknown">Unknown</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 text-muted">
              <span>Problem:</span>
              <select
                aria-label="Filter findings by official problem"
                value={problemFilter}
                onChange={(e) =>
                  setProblemFilter(e.target.value as 'all' | ProblemType)
                }
                className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-foreground"
              >
                <option value="all">All problems</option>
                <option value="rising_demand">+40% referral growth</option>
                <option value="department_fragmentation">12 departments</option>
                <option value="appointment_delay">21-day wait</option>
              </select>
            </label>
          </div>
        }
      />

      {filtered.length === 0 ? (
        <Card className="space-y-3 py-8 text-center text-xs text-muted">
          <p>No findings match the active filter criteria.</p>
          <Button
            variant="secondary"
            onClick={() => {
              setStatusFilter('all')
              setProblemFilter('all')
            }}
          >
            Reset filters
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {filtered.map((finding) => (
            <Card key={finding.id} className="flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <EvidenceStatus
                    status={finding.evidence_status}
                    confidence={finding.confidence}
                  />
                  <PriorityIndicator priority={finding.priority} />
                </div>

                <div>
                  <span className="font-mono text-[11px] text-muted">
                    {finding.id} · {formatProblemLabel(finding.problem_type)}
                  </span>
                  <h3 className="mt-0.5 text-sm font-semibold text-foreground">
                    {finding.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {finding.description}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[11px] text-muted">
                  <span>Depts: {finding.affected_department_ids.join(', ')}</span>
                  <span>·</span>
                  <span>Detected: {finding.created_at.slice(0, 10)}</span>
                </div>
              </div>

              <Button
                variant="secondary"
                onClick={() => onInspectFinding(finding.id)}
                className="w-full justify-center"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                Inspect Evidence &amp; Calculations
              </Button>
            </Card>
          ))}
        </div>
      )}
    </section>
  )
}
