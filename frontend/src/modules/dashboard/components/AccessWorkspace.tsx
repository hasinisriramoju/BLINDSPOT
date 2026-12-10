import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui'
import type { DashboardResponse } from '@/types'
import { LensInvestigationPanel } from '@/modules/dashboard/components/LensInvestigationPanel'
import { CoreMetricsStrip } from '@/modules/dashboard/components/CoreMetricsStrip'

interface AccessWorkspaceProps {
  data: DashboardResponse
  departmentId: string
  onSelectDepartment: (deptId: string) => void
  onInspectFinding: (findingId: string) => void
}

export function AccessWorkspace({
  data,
  departmentId,
  onSelectDepartment,
  onInspectFinding,
}: AccessWorkspaceProps) {
  const [showSupportingMetrics, setShowSupportingMetrics] = useState(false)

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            Why are students waiting, and what opportunities exist to improve access?
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Compare active queue size, completed wait median, and available appointment slots.
          </p>
        </div>

        <Button
          variant="secondary"
          onClick={() => onInspectFinding('F001')}
          className="shrink-0"
        >
          Inspect capacity evidence (F001)
        </Button>
      </div>

      <LensInvestigationPanel
        data={data}
        lens="access"
        selectedDepartmentId={departmentId}
        onSelectDepartment={onSelectDepartment}
      />

      <div className="rounded-xl border border-border bg-surface">
        <button
          type="button"
          aria-expanded={showSupportingMetrics}
          onClick={() => setShowSupportingMetrics((prev) => !prev)}
          className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-foreground hover:bg-background/50"
        >
          <span>Supporting operational metrics &amp; methodology notes</span>
          {showSupportingMetrics ? (
            <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-4 w-4 text-muted" aria-hidden="true" />
          )}
        </button>

        {showSupportingMetrics && (
          <div className="border-t border-border p-4">
            <CoreMetricsStrip data={data} />
          </div>
        )}
      </div>
    </div>
  )
}
