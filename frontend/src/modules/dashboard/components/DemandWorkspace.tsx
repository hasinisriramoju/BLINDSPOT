import { Button } from '@/components/ui'
import type { DashboardResponse } from '@/types'
import type { DemandSubTab } from '@/modules/dashboard/hooks/useDashboardData'
import { LensInvestigationPanel } from '@/modules/dashboard/components/LensInvestigationPanel'
import { DemandIceberg } from '@/modules/dashboard/components/DemandIceberg'
import { ServiceCoveragePanel } from '@/modules/dashboard/components/ServiceCoveragePanel'
import { CoreMetricsStrip } from '@/modules/dashboard/components/CoreMetricsStrip'

interface DemandWorkspaceProps {
  data: DashboardResponse
  activeTab: DemandSubTab
  onSelectTab: (tab: DemandSubTab) => void
  departmentId: string
  onSelectDepartment: (deptId: string) => void
  onInspectFinding: (findingId: string) => void
}

const DEMAND_TABS: { id: DemandSubTab; label: string }[] = [
  { id: 'trend', label: 'Demand trend' },
  { id: 'iceberg', label: 'Overlooked demand' },
  { id: 'coverage', label: 'Service coverage' },
  { id: 'metrics', label: 'Operational metrics' },
]

export function DemandWorkspace({
  data,
  activeTab,
  onSelectTab,
  departmentId,
  onSelectDepartment,
  onInspectFinding,
}: DemandWorkspaceProps) {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            What is happening to demand, and what might the university be overlooking?
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Explore one dimension at a time. Referral records reflect {departmentId} within the selected window.
          </p>
        </div>

        <Button
          variant="secondary"
          onClick={() => onInspectFinding('F003')}
          className="shrink-0"
        >
          Inspect demand evidence (F003)
        </Button>
      </div>

      <div
        role="tablist"
        aria-label="Demand exploration views"
        className="flex flex-wrap gap-2 border-b border-border pb-3"
      >
        {DEMAND_TABS.map((tab, idx) => {
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              id={`demand-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls="demand-tabpanel"
              tabIndex={active ? 0 : -1}
              onClick={() => onSelectTab(tab.id)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') {
                  e.preventDefault()
                  const nextTab = DEMAND_TABS[(idx + 1) % DEMAND_TABS.length]
                  onSelectTab(nextTab.id)
                  document.getElementById(`demand-tab-${nextTab.id}`)?.focus()
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault()
                  const prevTab =
                    DEMAND_TABS[(idx - 1 + DEMAND_TABS.length) % DEMAND_TABS.length]
                  onSelectTab(prevTab.id)
                  document.getElementById(`demand-tab-${prevTab.id}`)?.focus()
                } else if (e.key === 'Home') {
                  e.preventDefault()
                  onSelectTab(DEMAND_TABS[0].id)
                  document.getElementById(`demand-tab-${DEMAND_TABS[0].id}`)?.focus()
                } else if (e.key === 'End') {
                  e.preventDefault()
                  const last = DEMAND_TABS[DEMAND_TABS.length - 1]
                  onSelectTab(last.id)
                  document.getElementById(`demand-tab-${last.id}`)?.focus()
                }
              }}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors motion-reduce:transition-none ${
                active
                  ? 'bg-primary text-white'
                  : 'border border-border bg-surface text-foreground hover:bg-background'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      <div
        id="demand-tabpanel"
        role="tabpanel"
        aria-labelledby={`demand-tab-${activeTab}`}
      >
        {activeTab === 'trend' && (
          <LensInvestigationPanel
            data={data}
            lens="demand"
            selectedDepartmentId={departmentId}
            onSelectDepartment={onSelectDepartment}
          />
        )}

        {activeTab === 'iceberg' && <DemandIceberg data={data} />}

        {activeTab === 'coverage' && <ServiceCoveragePanel data={data} />}

        {activeTab === 'metrics' && <CoreMetricsStrip data={data} />}
      </div>
    </div>
  )
}
