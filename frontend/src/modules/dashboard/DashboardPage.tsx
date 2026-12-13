import { useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  ChevronDown,
  ChevronUp,
  History,
  RefreshCw,
  X,
} from 'lucide-react'
import {
  Button,
  DataFreshnessIndicator,
  DataModeLabel,
  DateRangeFilter,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  SyntheticDataBanner,
} from '@/components/ui'
import {
  useDashboardData,
  type DashboardView,
} from '@/modules/dashboard/hooks/useDashboardData'
import { REPORTING_PERIOD_PRESETS } from '@/modules/dashboard/utils/formatters'
import { InstitutionalPulse } from '@/modules/dashboard/components/InstitutionalPulse'
import { GuidedAttentionCard } from '@/modules/dashboard/components/GuidedAttentionCard'
import { CompactActionOutcomeStrip } from '@/modules/dashboard/components/CompactActionOutcomeStrip'
import { DemandWorkspace } from '@/modules/dashboard/components/DemandWorkspace'
import { CoordinationWorkspace } from '@/modules/dashboard/components/CoordinationWorkspace'
import { AccessWorkspace } from '@/modules/dashboard/components/AccessWorkspace'
import { PriorityFindingsPanel } from '@/modules/dashboard/components/PriorityFindingsPanel'
import { ActionJourneyPanel } from '@/modules/dashboard/components/ActionJourneyPanel'
import { OutcomeOverviewPanel } from '@/modules/dashboard/components/OutcomeOverviewPanel'
import { FindingEvidenceDrawer } from '@/modules/dashboard/components/FindingEvidenceDrawer'
import { DecisionModeWorkspace } from '@/modules/dashboard/components/DecisionModeWorkspace'

const LENS_SWITCHES: {
  id: Extract<DashboardView, 'demand' | 'coordination' | 'access'>
  label: string
}[] = [
  { id: 'demand', label: 'Demand' },
  { id: 'coordination', label: 'Coordination' },
  { id: 'access', label: 'Access Delay' },
]

export default function DashboardPage() {
  const {
    data,
    isLoading,
    error,
    reload,
    view,
    setView,
    decisionStage,
    decisionFindingId,
    openDecisionMode,
    setDecisionStage,
    demandTab,
    setDemandTab,
    coordinationTab,
    setCoordinationTab,
    departmentId,
    setDepartmentId,
    startDate,
    endDate,
    setDateRange,
    selectedFindingId,
    setSelectedFindingId,
    savedInvestigation,
    resumeSavedInvestigation,
    dismissResume,
  } = useDashboardData()

  const [showPeriodControls, setShowPeriodControls] = useState(false)
  const [showGovernanceDetails, setShowGovernanceDetails] = useState(false)

  const activeFinding =
    data?.priority_findings.find((f) => f.id === selectedFindingId) ?? null

  const activePreset = REPORTING_PERIOD_PRESETS.find(
    (p) => p.startDate === startDate && p.endDate === endDate
  )
  const periodSummaryLabel = activePreset
    ? activePreset.label
    : `${startDate} to ${endDate}`

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Leadership Command Center"
        description="See beyond the visible · Institutional wellbeing overview."
        badge={<DataModeLabel mode={data?.data_mode ?? 'synthetic'} />}
        actions={
          <button
            type="button"
            aria-expanded={showPeriodControls}
            onClick={() => setShowPeriodControls((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground hover:bg-background"
          >
            <Calendar className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>{periodSummaryLabel}</span>
            {showPeriodControls ? (
              <ChevronUp className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
            )}
          </button>
        }
      />

      {/* Consolidated expandable reporting-period & refresh controls */}
      {showPeriodControls && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select reporting period preset"
              value={activePreset?.id || 'custom'}
              onChange={(e) => {
                const preset = REPORTING_PERIOD_PRESETS.find(
                  (p) => p.id === e.target.value
                )
                if (preset) {
                  setDateRange({
                    startDate: preset.startDate,
                    endDate: preset.endDate,
                  })
                }
              }}
              className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
            >
              {REPORTING_PERIOD_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
              <option value="custom">Custom window</option>
            </select>

            <DateRangeFilter
              startDate={startDate}
              endDate={endDate}
              onChange={setDateRange}
            />
          </div>

          <Button variant="secondary" onClick={reload} disabled={isLoading}>
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                isLoading ? 'animate-spin motion-reduce:animate-none' : ''
              }`}
              aria-hidden="true"
            />
            Refresh data
          </Button>
        </div>
      )}

      {data && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <DataFreshnessIndicator
            windowLabel={`${data.reporting_period.start_date} to ${data.reporting_period.end_date}`}
            partialNote={`Updated ${data.last_data_update.slice(0, 10)}`}
          />

          <button
            type="button"
            aria-expanded={showGovernanceDetails}
            onClick={() => setShowGovernanceDetails((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted hover:text-foreground"
          >
            {data.warnings.length > 0 && (
              <AlertTriangle className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
            )}
            <span>Data notices ({data.warnings.length})</span>
            {showGovernanceDetails ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      )}

      {showGovernanceDetails && (
        <div className="space-y-3">
          <SyntheticDataBanner />
          {data && data.warnings.length > 0 && (
            <div
              role="status"
              className="space-y-1 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-foreground"
            >
              <p className="font-semibold text-warning">
                Data Completeness &amp; Evidence Notices
              </p>
              <ul className="list-disc space-y-0.5 pl-5 text-muted">
                {data.warnings.map((warning, idx) => (
                  <li key={idx}>{warning}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {isLoading && !data ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data ? (
        <EmptyState
          title="No institutional dashboard data"
          description="Seed the shared database or adjust your reporting window."
        />
      ) : view === 'overview' ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-border bg-surface px-5 py-4">
            <p className="text-xs font-medium text-muted">
              {data.university.name} · Director of Student Wellbeing
            </p>
            <p className="mt-1 text-sm text-foreground">
              Welcome. You have{' '}
              <strong>
                {data.priority_findings.length > 0
                  ? `${data.priority_findings.length} evidence-supported findings`
                  : 'no urgent findings'}
              </strong>{' '}
              for this period. Start with the priority issue below, or explore demand, coordination, and waiting times directly.
            </p>
          </div>

          {savedInvestigation && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/30 bg-accent/5 px-4 py-3 text-xs">
              <div className="flex items-center gap-2.5">
                <History className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <div>
                  <span className="font-semibold text-foreground">
                    Resume saved investigation:{' '}
                  </span>
                  <span className="text-foreground">
                    {savedInvestigation.findingId} · {savedInvestigation.findingTitle}
                  </span>
                  <span className="ml-2 text-muted">
                    (Stage: {savedInvestigation.stage} · {savedInvestigation.simulationId ? `Sim ${savedInvestigation.simulationId}` : 'in progress'})
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={resumeSavedInvestigation}>
                  Resume saved journey
                </Button>
                <button
                  type="button"
                  onClick={dismissResume}
                  aria-label="Dismiss saved investigation"
                  className="rounded p-1 text-muted hover:bg-surface hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          <GuidedAttentionCard
            findings={data.priority_findings}
            hasSavedJourney={Boolean(savedInvestigation)}
            onStartDecisionMode={(id) => openDecisionMode(id, 'discover')}
            onInspectFinding={(id) => setSelectedFindingId(id)}
            onViewAllFindings={() => setView('findings')}
          />

          <InstitutionalPulse
            data={data}
            activeView={view}
            onOpenView={(nextView) => setView(nextView)}
          />

          <CompactActionOutcomeStrip
            data={data}
            onOpenActions={() => setView('actions')}
            onOpenOutcomes={() => setView('outcomes')}
          />
        </div>
      ) : view === 'decision' ? (
        /* Decision Mode renders cleanly without redundant multi-tab WORKSPACE_NAV */
        <DecisionModeWorkspace
          data={data}
          finding={
            data.priority_findings.find((f) => f.id === decisionFindingId) ??
            data.priority_findings[0] ??
            null
          }
          stage={decisionStage}
          departmentId={departmentId}
          onSelectDepartment={setDepartmentId}
          onSelectStage={(nextStage) => setDecisionStage(nextStage)}
          onSelectFinding={(nextFindingId) =>
            setDecisionStage(decisionStage, nextFindingId)
          }
          onInspectEvidence={(id) => setSelectedFindingId(id)}
          onExit={() => setView('overview')}
        />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3">
            <Button
              variant="secondary"
              onClick={() => setView('overview')}
              className="w-fit"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Today
            </Button>

            {(view === 'demand' || view === 'coordination' || view === 'access') && (
              <nav
                aria-label="Switch problem area"
                className="flex flex-wrap gap-1.5"
              >
                {LENS_SWITCHES.map((item) => {
                  const active = view === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setView(item.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors motion-reduce:transition-none ${
                        active
                          ? 'bg-accent text-white'
                          : 'text-muted hover:bg-background hover:text-foreground'
                      }`}
                    >
                      {item.label}
                    </button>
                  )
                })}
              </nav>
            )}
          </div>

          {view === 'demand' && (
            <DemandWorkspace
              data={data}
              activeTab={demandTab}
              onSelectTab={setDemandTab}
              departmentId={departmentId}
              onSelectDepartment={setDepartmentId}
              onInspectFinding={(id) => setSelectedFindingId(id)}
            />
          )}

          {view === 'coordination' && (
            <CoordinationWorkspace
              data={data}
              activeTab={coordinationTab}
              onSelectTab={setCoordinationTab}
              departmentId={departmentId}
              onSelectDepartment={setDepartmentId}
              onInspectFinding={(id) => setSelectedFindingId(id)}
            />
          )}

          {view === 'access' && (
            <AccessWorkspace
              data={data}
              departmentId={departmentId}
              onSelectDepartment={setDepartmentId}
              onInspectFinding={(id) => setSelectedFindingId(id)}
            />
          )}

          {view === 'findings' && (
            <PriorityFindingsPanel
              findings={data.priority_findings}
              onInspectFinding={(id) => setSelectedFindingId(id)}
            />
          )}

          {view === 'actions' && <ActionJourneyPanel data={data} />}

          {view === 'outcomes' && <OutcomeOverviewPanel data={data} />}
        </div>
      )}

      <FindingEvidenceDrawer
        findingId={selectedFindingId}
        findingFallback={activeFinding}
        allEvidence={data?.evidence_metadata ?? []}
        onClose={() => setSelectedFindingId(null)}
      />
    </div>
  )
}
