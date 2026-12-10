import { useState } from 'react'
import { ActionLink, Card, EvidenceStatus } from '@/components/ui'
import type { DashboardResponse, EvidenceClassification } from '@/types'
import { formatMetricValue } from '@/modules/dashboard/utils/formatters'

interface DemandIcebergProps {
  data: DashboardResponse
}

type IcebergLayerId = 'visible' | 'unmet' | 'friction' | 'unknown'

interface IcebergLayer {
  id: IcebergLayerId
  label: string
  countText: string
  status: EvidenceClassification
  source: string
  definition: string
  limitation: string
}

export function DemandIceberg({ data }: DemandIcebergProps) {
  const [selectedId, setSelectedId] = useState<IcebergLayerId>('visible')

  const layers: IcebergLayer[] = [
    {
      id: 'visible',
      label: 'Visible Active Queue',
      countText: `${formatMetricValue(data.primary_metrics.active_waiting_list.value)} requests`,
      status: data.primary_metrics.active_waiting_list.evidence_status,
      source: data.primary_metrics.active_waiting_list.source,
      definition: 'Unresolved eligible requests currently in the active counselling queue.',
      limitation: 'Latest weekly snapshot; does not include students who exited prior to booking.',
    },
    {
      id: 'unmet',
      label: 'Abandoned Booking Attempts',
      countText: `${data.demand_summary.abandoned_booking_attempts} attempts`,
      status: data.primary_metrics.abandoned_booking_attempts.evidence_status,
      source: 'booking_records.json (E001/E003 deduplicated)',
      definition: 'Booking attempts exited before completion; possible access friction requiring further demand validation (not verified unmet demand).',
      limitation: 'Never combined with anonymous feedback; repeat attempts or subsequent resolutions require deeper demand analysis.',
    },
    {
      id: 'friction',
      label: 'Voluntary Friction Signals',
      countText: `${data.demand_summary.anonymous_reports} reports`,
      status: 'possible',
      source: 'student_feedback.json',
      definition: 'Optional anonymous submissions describing barriers; 180 submissions do not equal 180 unique students.',
      limitation: 'Voluntary sample; may overlap operational records and is never summed with queue or abandoned counts.',
    },
    {
      id: 'unknown',
      label: 'Silent / Unobserved Demand',
      countText: 'Unknown',
      status: 'unknown',
      source: 'Evidence Validation Rule',
      definition: 'Students who neither approached support nor submitted voluntary feedback.',
      limitation: 'Completely unobserved demand must remain Unknown (null), never zero or fabricated.',
    },
  ]

  const activeLayer = layers.find((l) => l.id === selectedId) ?? layers[0]

  return (
    <Card className="flex flex-col justify-between gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-foreground">
            Demand Visibility Iceberg
          </h3>
          <p className="mt-0.5 text-xs text-muted">
            Conceptual illustration — not drawn to scale. Select a layer to inspect evidence rules.
          </p>
        </div>
        <ActionLink to="/demand">Explore Overlooked Demand</ActionLink>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <svg
          viewBox="0 0 320 230"
          role="img"
          aria-label="Conceptual Demand Visibility Iceberg with four selectable layers"
          className="h-56 w-full rounded-lg border border-border bg-background/50 p-2"
        >
          <line
            x1="12"
            y1="68"
            x2="308"
            y2="68"
            stroke="#487A9B"
            strokeDasharray="4 4"
            strokeWidth="1.5"
          />
          <text x="16" y="62" fontSize="9" fill="#487A9B" fontWeight="600">
            VISIBLE LINE
          </text>

          {/* Layer 1: Visible */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={selectedId === 'visible'}
            onClick={() => setSelectedId('visible')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') setSelectedId('visible')
            }}
            className="cursor-pointer"
          >
            <polygon
              points="160,14 218,64 102,64"
              fill={selectedId === 'visible' ? '#168575' : '#142D3B'}
              className="transition-colors motion-reduce:transition-none"
            />
            <text x="160" y="48" textAnchor="middle" fontSize="10" fill="#FFFFFF" fontWeight="600">
              Active Queue ({formatMetricValue(data.primary_metrics.active_waiting_list.value)})
            </text>
          </g>

          {/* Layer 2: Abandoned */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={selectedId === 'unmet'}
            onClick={() => setSelectedId('unmet')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') setSelectedId('unmet')
            }}
            className="cursor-pointer"
          >
            <polygon
              points="96,74 224,74 244,114 76,114"
              fill={selectedId === 'unmet' ? '#B45309' : '#487A9B'}
              className="transition-colors motion-reduce:transition-none"
            />
            <text x="160" y="98" textAnchor="middle" fontSize="10" fill="#FFFFFF" fontWeight="600">
              Abandoned Attempts ({data.demand_summary.abandoned_booking_attempts})
            </text>
          </g>

          {/* Layer 3: Voluntary Friction */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={selectedId === 'friction'}
            onClick={() => setSelectedId('friction')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') setSelectedId('friction')
            }}
            className="cursor-pointer"
          >
            <polygon
              points="72,120 248,120 264,160 56,160"
              fill={selectedId === 'friction' ? '#B45309' : '#64748B'}
              className="transition-colors motion-reduce:transition-none"
            />
            <text x="160" y="144" textAnchor="middle" fontSize="10" fill="#FFFFFF" fontWeight="600">
              Anonymous Reports ({data.demand_summary.anonymous_reports})
            </text>
          </g>

          {/* Layer 4: Unknown */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={selectedId === 'unknown'}
            onClick={() => setSelectedId('unknown')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') setSelectedId('unknown')
            }}
            className="cursor-pointer"
          >
            <polygon
              points="52,166 268,166 286,214 34,214"
              fill={selectedId === 'unknown' ? '#142D3B' : '#CBD5E1'}
              className="transition-colors motion-reduce:transition-none"
            />
            <text
              x="160"
              y="194"
              textAnchor="middle"
              fontSize="10"
              fill={selectedId === 'unknown' ? '#FFFFFF' : '#172B3A'}
              fontWeight="600"
            >
              Silent Demand: Unknown (never fabricated)
            </text>
          </g>
        </svg>

        <div className="flex flex-col justify-between rounded-xl border border-border bg-background/60 p-4 text-xs">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-foreground">{activeLayer.label}</span>
              <EvidenceStatus status={activeLayer.status} />
            </div>
            <p className="text-xl font-semibold text-foreground tabular-nums">
              {activeLayer.countText}
            </p>
            <p className="text-muted">{activeLayer.definition}</p>
            <p className="text-[11px] text-muted">
              <strong>Source:</strong> {activeLayer.source}
            </p>
          </div>
          <p className="mt-3 border-t border-border pt-2 text-[11px] text-warning">
            {activeLayer.limitation}
          </p>
        </div>
      </div>
    </Card>
  )
}
