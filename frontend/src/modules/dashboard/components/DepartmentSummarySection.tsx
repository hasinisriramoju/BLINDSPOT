import { useMemo, useState } from 'react'
import { Lock } from 'lucide-react'
import {
  Card,
  EvidenceStatus,
  ResponsiveTable,
  SectionHeader,
  type TableColumn,
} from '@/components/ui'
import type { DepartmentSummary } from '@/types'
import {
  formatMetricValue,
  sortDepartments,
  type DeptSortField,
} from '@/modules/dashboard/utils/formatters'

interface DepartmentSummarySectionProps {
  departments: DepartmentSummary[]
  selectedDepartmentId: string
  onSelectDepartment: (deptId: string) => void
  effortModuleReady: boolean
}

export function DepartmentSummarySection({
  departments,
  selectedDepartmentId,
  onSelectDepartment,
  effortModuleReady,
}: DepartmentSummarySectionProps) {
  const [search, setSearch] = useState('')
  const [sortField, setSortField] = useState<DeptSortField>('department_id')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [viewMode, setViewMode] = useState<'both' | 'table'>('both')

  const filteredAndSorted = useMemo(() => {
    const query = search.trim().toLowerCase()
    const filtered = query
      ? departments.filter(
          (d) =>
            d.department_name.toLowerCase().includes(query) ||
            d.department_id.toLowerCase().includes(query)
        )
      : departments
    return sortDepartments(filtered, sortField, sortDir)
  }, [departments, search, sortField, sortDir])

  const selectedDept =
    departments.find((d) => d.department_id === selectedDepartmentId) ??
    departments[0]

  const columns: TableColumn<DepartmentSummary>[] = [
    {
      key: 'department',
      header: 'Department',
      render: (row) => (
        <button
          type="button"
          onClick={() => onSelectDepartment(row.department_id)}
          className={`text-left font-medium hover:underline ${
            row.department_id === selectedDepartmentId
              ? 'text-accent'
              : 'text-foreground'
          }`}
        >
          <span className="font-mono text-xs text-muted">{row.department_id}</span>{' '}
          {row.department_name}
        </button>
      ),
    },
    {
      key: 'referrals',
      header: 'Referrals',
      align: 'right',
      render: (row) => (
        <span className="tabular-nums">
          {formatMetricValue(row.referral_count, '', 'N/A')}
        </span>
      ),
    },
    {
      key: 'handoffs',
      header: 'Handoffs',
      align: 'right',
      render: (row) => (
        <span className="text-xs text-muted tabular-nums">
          {row.handoff_count !== null && row.handoff_count !== undefined
            ? row.handoff_count
            : 'Awaiting data'}
        </span>
      ),
    },
    {
      key: 'capacity',
      header: 'Slots / wk',
      align: 'right',
      render: (row) => (
        <span className="tabular-nums">
          {formatMetricValue(row.weekly_capacity)}
        </span>
      ),
    },
    {
      key: 'wait',
      header: 'Wait (days)',
      align: 'right',
      render: (row) => (
        <span className="tabular-nums">
          {formatMetricValue(row.current_wait_days, 'd')}
        </span>
      ),
    },
    {
      key: 'admin',
      header: 'Admin hrs/wk',
      align: 'right',
      render: (row) => (
        <span className="tabular-nums">
          {formatMetricValue(row.administrative_hours, 'h')}
        </span>
      ),
    },
    {
      key: 'survey',
      header: 'Survey Rate',
      align: 'right',
      render: (row) =>
        row.privacy_suppressed ? (
          <span className="inline-flex items-center gap-1 text-xs text-muted">
            <Lock className="h-3 w-3" aria-hidden="true" />
            Suppressed (&lt;10)
          </span>
        ) : (
          <span className="tabular-nums">
            {formatMetricValue(row.survey_response_rate, '%')}
          </span>
        ),
    },
    {
      key: 'status',
      header: 'Evidence',
      render: (row) => <EvidenceStatus status={row.evidence_status} />,
    },
  ]

  // 12-department ring geometry
  const cx = 150
  const cy = 125
  const radius = 92

  return (
    <section aria-label="12-Department Institutional Overview" className="space-y-4">
      <SectionHeader
        title="12-Department Institutional Overview"
        description="Neutral capacity, wait, and survey comparison across all 12 departments. High volume does not imply poor performance."
        action={
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="search"
              aria-label="Filter departments"
              placeholder="Search department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-foreground"
            />
            <label className="inline-flex items-center gap-1.5 text-muted">
              <span>Sort:</span>
              <select
                aria-label="Sort departments by column"
                value={sortField}
                onChange={(e) => {
                  const next = e.target.value as DeptSortField
                  setSortField(next)
                  setSortDir(next === 'department_id' || next === 'department_name' ? 'asc' : 'desc')
                }}
                className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-foreground"
              >
                <option value="department_id">ID</option>
                <option value="department_name">Name</option>
                <option value="current_wait_days">Wait days</option>
                <option value="weekly_capacity">Slots/wk</option>
                <option value="backlog_requests">Backlog</option>
              </select>
            </label>
            <button
              type="button"
              onClick={() => setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
              className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-foreground hover:bg-background"
            >
              {sortDir === 'asc' ? 'Asc ↑' : 'Desc ↓'}
            </button>
            {selectedDepartmentId !== 'D001' && (
              <button
                type="button"
                onClick={() => onSelectDepartment('D001')}
                className="rounded-lg border border-accent/40 bg-accent/5 px-2.5 py-1.5 text-xs font-medium text-accent hover:bg-accent/10"
              >
                Reset to D001
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                setViewMode((prev) => (prev === 'both' ? 'table' : 'both'))
              }
              className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-foreground hover:bg-background"
            >
              {viewMode === 'both' ? 'Table Only' : 'Show Network + Table'}
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {viewMode === 'both' && (
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                Conceptual 12-Department Overview
              </h3>
              <span className="text-[11px] text-muted">
                {effortModuleReady ? 'Observed handoffs' : 'Conceptual hub (handoffs not yet connected)'}
              </span>
            </div>

            <svg
              viewBox="0 0 300 250"
              role="img"
              aria-label="12-department institutional hub"
              className="h-60 w-full rounded-lg border border-border bg-background/40"
            >
              <circle
                cx={cx}
                cy={cy}
                r="26"
                fill="#142D3B"
              />
              <text
                x={cx}
                y={cy + 3}
                textAnchor="middle"
                fontSize="8"
                fill="#FFFFFF"
                fontWeight="700"
              >
                BLINDSPOT
              </text>

              {departments.map((dept, index) => {
                const angle = (index / Math.max(1, departments.length)) * Math.PI * 2 - Math.PI / 2
                const x = cx + Math.cos(angle) * radius
                const y = cy + Math.sin(angle) * radius
                const isSelected = dept.department_id === selectedDepartmentId
                return (
                  <g
                    key={dept.department_id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Select ${dept.department_name}`}
                    onClick={() => onSelectDepartment(dept.department_id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        onSelectDepartment(dept.department_id)
                      }
                    }}
                    className="cursor-pointer"
                  >
                    <line
                      x1={cx}
                      y1={cy}
                      x2={x}
                      y2={y}
                      stroke={isSelected ? '#168575' : '#CBD5E1'}
                      strokeWidth={isSelected ? 2 : 1}
                    />
                    <circle
                      cx={x}
                      cy={y}
                      r={isSelected ? 17 : 14}
                      fill={isSelected ? '#168575' : '#FFFFFF'}
                      stroke={isSelected ? '#142D3B' : '#94A3B8'}
                      strokeWidth={1.5}
                    />
                    <text
                      x={x}
                      y={y + 3}
                      textAnchor="middle"
                      fontSize="8"
                      fontWeight="600"
                      fill={isSelected ? '#FFFFFF' : '#172B3A'}
                    >
                      {dept.department_id}
                    </text>
                  </g>
                )
              })}
            </svg>

            {selectedDept && (
              <div className="space-y-1.5 rounded-lg border border-border bg-background/60 p-3 text-xs">
                <p className="font-semibold text-foreground">
                  {selectedDept.department_id} · {selectedDept.department_name}
                </p>
                <p className="text-muted">
                  Capacity: {formatMetricValue(selectedDept.weekly_capacity, ' slots/wk')} · Wait:{' '}
                  {formatMetricValue(selectedDept.current_wait_days, 'd')} · Backlog:{' '}
                  {formatMetricValue(selectedDept.backlog_requests)}
                </p>
                <p className="text-[11px] text-muted">
                  {selectedDept.department_id === 'D001'
                    ? 'Observed referral volume: 700 current / 500 previous. Cross-department handoffs await workload tracking.'
                    : 'Capacity and survey context available; cross-department handoffs await workload tracking.'}
                </p>
              </div>
            )}
          </Card>
        )}

        <div className={viewMode === 'both' ? 'xl:col-span-2' : 'xl:col-span-3'}>
          <ResponsiveTable
            columns={columns}
            rows={filteredAndSorted}
            getRowKey={(row) => row.department_id}
            emptyTitle="No matching departments"
            emptyDescription="Clear your department search filter to view all 12 departments."
          />
        </div>
      </div>
    </section>
  )
}
