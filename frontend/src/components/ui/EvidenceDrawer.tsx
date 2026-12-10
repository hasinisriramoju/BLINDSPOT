import { useEffect } from 'react'
import { X } from 'lucide-react'
import type { EvidenceDetailItem } from '@/types'
import { EvidenceStatus } from './EvidenceStatus'
import { DataModeLabel } from './DataModeLabel'
import { Button } from './Button'

interface EvidenceDrawerProps {
  open: boolean
  title: string
  summary?: string
  items: EvidenceDetailItem[]
  onClose: () => void
}

export function EvidenceDrawer({
  open,
  title,
  summary,
  items,
  onClose,
}: EvidenceDrawerProps) {
  useEffect(() => {
    if (!open) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-primary/40"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-border bg-surface shadow-xl">
        <header className="flex items-start justify-between gap-3 border-b border-border p-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted">
              Supporting Evidence
            </p>
            <h2 className="mt-1 text-lg font-semibold text-foreground">{title}</h2>
          </div>
          <Button
            variant="secondary"
            onClick={onClose}
            aria-label="Close evidence drawer"
            className="px-2.5 py-2"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {summary && <p className="text-sm text-muted">{summary}</p>}

          {items.length === 0 ? (
            <p className="rounded-lg border border-border bg-background p-4 text-xs text-muted">
              No supporting evidence records are attached to this selection yet.
            </p>
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.evidence_id}
                  className="space-y-2 rounded-xl border border-border bg-background/50 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-foreground">
                      {item.evidence_id} · {item.source}
                    </span>
                    <EvidenceStatus
                      status={item.classification}
                      confidence={item.confidence}
                    />
                  </div>

                  <p className="text-sm font-medium text-foreground">
                    {item.metric}:{' '}
                    {item.value === null ? 'Unknown' : `${item.value} ${item.unit}`}
                  </p>

                  <p className="text-xs text-muted">
                    Observation window: {item.period_start} to {item.period_end}
                  </p>

                  {item.notes && (
                    <p className="text-xs text-muted">{item.notes}</p>
                  )}

                  {item.synthetic && <DataModeLabel mode="synthetic" />}
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}
