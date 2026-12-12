import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, X } from 'lucide-react'
import {
  ActionLink,
  DataModeLabel,
  ErrorState,
  EvidenceStatus,
  InsufficientEvidenceState,
  LoadingSkeleton,
  PriorityIndicator,
} from '@/components/ui'
import { extractApiError, fetchFindingDetail } from '@/services/api'
import type { EvidenceDetailItem, Finding } from '@/types'
import { formatProblemLabel } from '@/modules/dashboard/utils/formatters'

interface FindingEvidenceDrawerProps {
  findingId: string | null
  findingFallback: Finding | null
  allEvidence: EvidenceDetailItem[]
  onClose: () => void
}

type DrawerSection = 'knowledge' | 'calculation' | 'records' | 'limitations'

function getPrimaryMetricCallout(finding: Finding): {
  label: string
  value: string
} {
  const entries = Object.entries(finding.metrics).filter(
    ([, val]) => val !== null && val !== undefined
  )
  if (entries.length === 0) {
    return { label: 'Primary supporting metric', value: 'Unknown' }
  }
  const [key, val] = entries[0]
  return {
    label: key.replaceAll('_', ' '),
    value: String(val),
  }
}

export function FindingEvidenceDrawer({
  findingId,
  findingFallback,
  allEvidence,
  onClose,
}: FindingEvidenceDrawerProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  const [detailFinding, setDetailFinding] = useState<Finding | null>(null)
  const [detailEvidence, setDetailEvidence] = useState<EvidenceDetailItem[]>([])
  const [loadedForId, setLoadedForId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [openSections, setOpenSections] = useState<Record<DrawerSection, boolean>>({
    knowledge: false,
    calculation: false,
    records: false,
    limitations: false,
  })

  useEffect(() => {
    if (!findingId) return

    previousFocusRef.current = document.activeElement as HTMLElement | null
    closeButtonRef.current?.focus()

    let active = true

    fetchFindingDetail(findingId)
      .then((res) => {
        if (!active) return
        setDetailFinding(res.finding)
        setDetailEvidence(res.evidence)
        setError(null)
        setLoadedForId(findingId)
      })
      .catch((err) => {
        if (!active) return
        if (!findingFallback) {
          setError(extractApiError(err).detail)
        }
        setLoadedForId(findingId)
      })

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)

    return () => {
      active = false
      window.removeEventListener('keydown', onKeyDown)
      previousFocusRef.current?.focus?.()
    }
  }, [findingId, findingFallback, onClose])

  if (!findingId) return null

  const isLoading = loadedForId !== findingId
  const finding =
    detailFinding && detailFinding.id === findingId
      ? detailFinding
      : findingFallback
  const attachedEvidence =
    detailFinding && detailFinding.id === findingId && detailEvidence.length > 0
      ? detailEvidence
      : finding
      ? allEvidence.filter((ev) => finding.evidence_ids.includes(ev.evidence_id))
      : []
  const inv = finding?.investigation
  const primaryMetric = finding ? getPrimaryMetricCallout(finding) : null

  const toggleSection = (key: DrawerSection) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-primary/45"
      role="dialog"
      aria-modal="true"
      aria-label={
        finding
          ? `Evidence investigation for ${finding.title}`
          : 'Evidence investigation drawer'
      }
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-border bg-surface shadow-xl">
        <header className="flex items-start justify-between gap-3 border-b border-border p-5">
          {finding ? (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-accent">
                  {finding.id}
                </span>
                <EvidenceStatus
                  status={finding.evidence_status}
                  confidence={finding.confidence}
                />
                <PriorityIndicator priority={finding.priority} />
              </div>
              <h2 className="text-lg font-semibold text-foreground">
                {finding.title}
              </h2>
              <p className="text-xs text-muted">
                {formatProblemLabel(finding.problem_type)}
              </p>
            </div>
          ) : (
            <div>
              <span className="font-mono text-xs font-semibold text-accent">
                {findingId}
              </span>
              <h2 className="mt-1 text-lg font-semibold text-foreground">
                Evidence Investigation
              </h2>
            </div>
          )}

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close evidence investigation drawer"
            className="inline-flex items-center justify-center rounded-lg border border-border bg-surface px-2.5 py-2 text-foreground hover:bg-background"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {isLoading && !finding ? (
            <LoadingSkeleton rows={4} />
          ) : error ? (
            <ErrorState message={error} compact />
          ) : !finding ? (
            <InsufficientEvidenceState
              compact
              title="Finding not found"
              description={`No validated finding matched identifier ${findingId}.`}
            />
          ) : (
            <>
              {/* Concise default summary */}
              <p className="text-sm leading-relaxed text-foreground">
                {finding.description}
              </p>

              {primaryMetric && (
                <div className="flex items-center justify-between rounded-xl border border-border bg-background/60 px-4 py-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-muted">
                      {primaryMetric.label}
                    </p>
                    <p className="mt-0.5 text-xl font-semibold text-foreground tabular-nums">
                      {primaryMetric.value}
                    </p>
                  </div>
                  <ActionLink to={finding.target_route} variant="button">
                    Open Next Step
                  </ActionLink>
                </div>
              )}

              {/* Progressive disclosure sections */}
              <div className="divide-y divide-border rounded-xl border border-border bg-surface">
                {inv && (
                  <div>
                    <button
                      type="button"
                      aria-expanded={openSections.knowledge}
                      onClick={() => toggleSection('knowledge')}
                      className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-foreground hover:bg-background/50"
                    >
                      <span>What we know, estimate, and don&apos;t know</span>
                      {openSections.knowledge ? (
                        <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-muted" aria-hidden="true" />
                      )}
                    </button>
                    {openSections.knowledge && (
                      <div className="space-y-3 border-t border-border bg-background/40 px-4 py-3">
                        <div>
                          <p className="font-semibold text-foreground">What we know</p>
                          <ul className="mt-1 list-disc space-y-1 pl-4 text-muted">
                            {inv.what_is_known.map((line, i) => (
                              <li key={i}>{line}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">What we estimate</p>
                          <ul className="mt-1 list-disc space-y-1 pl-4 text-muted">
                            {inv.what_is_estimated.map((line, i) => (
                              <li key={i}>{line}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <p className="font-semibold text-warning">What remains unknown</p>
                          <ul className="mt-1 list-disc space-y-1 pl-4 text-muted">
                            {inv.what_remains_unknown.map((line, i) => (
                              <li key={i}>{line}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {inv && (
                  <div>
                    <button
                      type="button"
                      aria-expanded={openSections.calculation}
                      onClick={() => toggleSection('calculation')}
                      className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-foreground hover:bg-background/50"
                    >
                      <span>How this was calculated &amp; observation scope</span>
                      {openSections.calculation ? (
                        <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-muted" aria-hidden="true" />
                      )}
                    </button>
                    {openSections.calculation && (
                      <div className="space-y-2 border-t border-border bg-background/40 px-4 py-3 text-muted">
                        <p className="font-mono text-[11px] text-foreground">
                          Formula: {inv.calculation}
                        </p>
                        <p>
                          Affected departments: {finding.affected_department_ids.join(', ')}
                        </p>
                        <p>Detected: {finding.created_at.slice(0, 10)}</p>
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <button
                    type="button"
                    aria-expanded={openSections.records}
                    onClick={() => toggleSection('records')}
                    className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-foreground hover:bg-background/50"
                  >
                    <span>Supporting records ({attachedEvidence.length})</span>
                    {openSections.records ? (
                      <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-muted" aria-hidden="true" />
                    )}
                  </button>
                  {openSections.records && (
                    <div className="space-y-2.5 border-t border-border bg-background/40 px-4 py-3">
                      {attachedEvidence.length === 0 ? (
                        <InsufficientEvidenceState
                          compact
                          description="No raw evidence summaries are attached to this finding."
                        />
                      ) : (
                        attachedEvidence.map((ev) => (
                          <div
                            key={ev.evidence_id}
                            className="space-y-1 rounded-lg border border-border bg-surface p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono font-semibold text-foreground">
                                {ev.evidence_id} · {ev.source}
                              </span>
                              <EvidenceStatus
                                status={ev.classification}
                                confidence={ev.confidence}
                              />
                            </div>
                            <p className="font-medium text-foreground">
                              {ev.metric}:{' '}
                              {ev.value === null ? 'Unknown' : `${ev.value} ${ev.unit}`}
                            </p>
                            <p className="text-muted">
                              Period: {ev.period_start} to {ev.period_end}
                            </p>
                            {ev.notes && <p className="text-warning">{ev.notes}</p>}
                            {ev.synthetic && <DataModeLabel mode="synthetic" />}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {inv && (
                  <div>
                    <button
                      type="button"
                      aria-expanded={openSections.limitations}
                      onClick={() => toggleSection('limitations')}
                      className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-foreground hover:bg-background/50"
                    >
                      <span>Assumptions &amp; limitations</span>
                      {openSections.limitations ? (
                        <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-muted" aria-hidden="true" />
                      )}
                    </button>
                    {openSections.limitations && (
                      <div className="space-y-2 border-t border-border bg-background/40 px-4 py-3 text-muted">
                        <p className="font-semibold text-foreground">Assumptions</p>
                        <ul className="list-disc space-y-1 pl-4">
                          {inv.assumptions.map((a, i) => (
                            <li key={i}>{a}</li>
                          ))}
                        </ul>
                        <p className="pt-1 font-semibold text-foreground">Limitations</p>
                        <ul className="list-disc space-y-1 pl-4">
                          {inv.limitations.map((l, i) => (
                            <li key={i}>{l}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {finding && (
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background/60 p-4">
            <span className="text-xs text-muted">
              {inv?.recommended_action || 'Proceed to module investigation.'}
            </span>
            <ActionLink to={finding.target_route} variant="button">
              Continue Investigation
            </ActionLink>
          </footer>
        )}
      </aside>
    </div>
  )
}
