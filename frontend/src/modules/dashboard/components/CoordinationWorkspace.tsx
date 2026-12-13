import { Button } from '@/components/ui'
import type { DashboardResponse } from '@/types'
import type { CoordinationSubTab } from '@/modules/dashboard/hooks/useDashboardData'
import { LensInvestigationPanel } from '@/modules/dashboard/components/LensInvestigationPanel'
import { HumanEffortOverview } from '@/modules/dashboard/components/HumanEffortOverview'
import { DepartmentSummarySection } from '@/modules/dashboard/components/DepartmentSummarySection'

interface CoordinationWorkspaceProps {
  data: DashboardResponse
  activeTab: CoordinationSubTab
  onSelectTab: (tab: CoordinationSubTab) => void
  departmentId: string
  onSelectDepartment: (deptId: string) => void
  onInspectFinding: (findingId: string) => void
}

export function CoordinationWorkspace({
  data,
  activeTab,
  onSelectTab,
  departmentId,
  onSelectDepartment,
  onInspectFinding,
}: CoordinationWorkspaceProps) {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            Where does institutional fragmentation create unnecessary difficulty?
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Staff Workload Intelligence is integrated for departmental hours and capacity; cross-department referral edges are shown where recorded.
          </p>
        </div>

        <Button
          variant="secondary"
          onClick={() => onInspectFinding('F002')}
          className="shrink-0"
        >
          Inspect friction evidence (F002)
        </Button>
      </div>

      <div
        role="tablist"
        aria-label="Service coordination views"
        className="flex flex-wrap gap-2 border-b border-border pb-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'network'}
          onClick={() => onSelectTab('network')}
          className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors motion-reduce:transition-none ${
            activeTab === 'network'
              ? 'bg-primary text-white'
              : 'border border-border bg-surface text-foreground hover:bg-background'
          }`}
        >
          Department overview &amp; effort
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'table'}
          onClick={() => onSelectTab('table')}
          className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors motion-reduce:transition-none ${
            activeTab === 'table'
              ? 'bg-primary text-white'
              : 'border border-border bg-surface text-foreground hover:bg-background'
          }`}
        >
          Full 12-department table
        </button>
      </div>

      {activeTab === 'network' ? (
        <div className="space-y-5">
          <LensInvestigationPanel
            data={data}
            lens="fragmentation"
            selectedDepartmentId={departmentId}
            onSelectDepartment={onSelectDepartment}
          />
          <HumanEffortOverview data={data} />
        </div>
      ) : (
        <DepartmentSummarySection
          departments={data.department_summaries}
          selectedDepartmentId={departmentId}
          onSelectDepartment={onSelectDepartment}
          effortModuleReady={data.module_availability.effort_module}
        />
      )}
    </div>
  )
}
