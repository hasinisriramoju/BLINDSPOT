import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useDecisionContext } from '@/hooks/useDecisionContext'
import { isValidDateRange } from '@/lib/validation'
import { extractApiError, fetchDashboard } from '@/services/api'
import type { DashboardResponse } from '@/types'
import type { InstitutionalLens } from '@/modules/dashboard/utils/formatters'
import {
  clearResumeInvestigation,
  loadResumeInvestigation,
  saveResumeInvestigation,
  type ResumeInvestigationRecord,
} from '@/modules/dashboard/utils/resumeState'

export type DashboardView =
  | 'overview'
  | 'decision'
  | 'demand'
  | 'coordination'
  | 'access'
  | 'findings'
  | 'actions'
  | 'outcomes'

export type DecisionStage =
  | 'discover'
  | 'validate'
  | 'understand'
  | 'simulate'
  | 'approve'
  | 'verify'

export type DemandSubTab = 'trend' | 'iceberg' | 'coverage' | 'metrics'
export type CoordinationSubTab = 'network' | 'table'

const DEFAULT_START = '2026-11-10'
const DEFAULT_END = '2026-12-09'
const DEFAULT_DEPT = 'D001'

function parseView(value: string | null): DashboardView {
  if (
    value === 'decision' ||
    value === 'demand' ||
    value === 'coordination' ||
    value === 'access' ||
    value === 'findings' ||
    value === 'actions' ||
    value === 'outcomes'
  ) {
    return value
  }
  return 'overview'
}

function parseDecisionStage(value: string | null): DecisionStage {
  if (
    value === 'validate' ||
    value === 'understand' ||
    value === 'simulate' ||
    value === 'approve' ||
    value === 'verify'
  ) {
    return value
  }
  return 'discover'
}

function parseDemandTab(value: string | null): DemandSubTab {
  if (value === 'iceberg' || value === 'coverage' || value === 'metrics') {
    return value
  }
  return 'trend'
}

function parseCoordinationTab(value: string | null): CoordinationSubTab {
  return value === 'table' ? 'table' : 'network'
}

export function viewToLens(view: DashboardView): InstitutionalLens {
  if (view === 'coordination') return 'fragmentation'
  if (view === 'access') return 'access'
  return 'demand'
}

export function useDashboardData() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { user } = useAuth()
  const {
    context,
    setDecisionScope,
    startNewJourney,
    syncFromSearchParams,
    updateDecisionContext,
  } = useDecisionContext()
  const scopeUni = user?.university_id || 'UNI001'
  const scopeUser = user?.user_id || 'U-DIR-001'

  const rawView = searchParams.get('view')
  const legacyLens = searchParams.get('lens')
  const view: DashboardView = rawView
    ? parseView(rawView)
    : legacyLens === 'fragmentation'
    ? 'coordination'
    : legacyLens === 'access'
    ? 'access'
    : 'overview'

  const decisionStage = parseDecisionStage(searchParams.get('stage'))
  const decisionFindingId =
    searchParams.get('df') ?? searchParams.get('finding_id')
  const demandTab = parseDemandTab(searchParams.get('tab'))
  const coordinationTab = parseCoordinationTab(searchParams.get('ctab'))
  const departmentId =
    searchParams.get('dept') || searchParams.get('department_id') || DEFAULT_DEPT
  const startDate =
    searchParams.get('start') || searchParams.get('start_date') || DEFAULT_START
  const endDate =
    searchParams.get('end') || searchParams.get('end_date') || DEFAULT_END
  const selectedFindingId = searchParams.get('finding')

  const [data, setData] = useState<DashboardResponse | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState<number>(0)
  const [resumeTick, setResumeTick] = useState<number>(0)

  const rangeValid = isValidDateRange(startDate, endDate)

  useEffect(() => {
    if (!rangeValid) return
    let active = true

    fetchDashboard({
      department_id: departmentId,
      start_date: startDate,
      end_date: endDate,
    })
      .then((response) => {
        if (!active) return
        setData(response)
        setFetchError(null)
      })
      .catch((err) => {
        if (!active) return
        setData(null)
        setFetchError(extractApiError(err).detail)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [departmentId, startDate, endDate, rangeValid, reloadTick])

  // Sync URL parameters and dashboard findings into shared DecisionContext
  useEffect(() => {
    syncFromSearchParams(searchParams)
  }, [searchParams, syncFromSearchParams])

  useEffect(() => {
    if (!data) return
    const activeFinding =
      data.priority_findings.find((f) => f.id === (decisionFindingId || selectedFindingId)) ??
      data.priority_findings[0] ??
      null
    setDecisionScope({
      finding_id: decisionFindingId ?? activeFinding?.id ?? '',
      department_id: departmentId,
      evidence_ids: activeFinding?.evidence_ids ?? [],
      start_date: startDate,
      end_date: endDate,
    })
  }, [
    data,
    decisionFindingId,
    selectedFindingId,
    departmentId,
    startDate,
    endDate,
    setDecisionScope,
  ])

  // Persist last viewed Decision Mode context safely (scoped to user & university)
  useEffect(() => {
    if (view !== 'decision' || !data) return
    const targetFinding =
      data.priority_findings.find((f) => f.id === decisionFindingId) ??
      data.priority_findings[0]
    if (!targetFinding) return

    saveResumeInvestigation(scopeUni, scopeUser, {
      findingId: targetFinding.id,
      findingTitle: targetFinding.title,
      departmentId,
      stage: decisionStage,
      startDate,
      endDate,
      updatedAt: new Date().toISOString(),
      simulationId: context.simulation_id,
      interventionId: context.intervention_id,
      taskId: context.task_id,
      outcomeId: context.outcome_id,
      strategy: context.strategy,
      scenario: context.scenario,
      reviewedStages: context.reviewed_stages,
    })
  }, [
    view,
    decisionStage,
    decisionFindingId,
    departmentId,
    startDate,
    endDate,
    data,
    scopeUni,
    scopeUser,
    context.simulation_id,
    context.intervention_id,
    context.task_id,
    context.outcome_id,
    context.strategy,
    context.scenario,
    context.reviewed_stages,
  ])

  const savedInvestigation: ResumeInvestigationRecord | null =
    data && resumeTick >= 0
      ? loadResumeInvestigation(scopeUni, scopeUser, data.priority_findings)
      : null

  const dismissResume = () => {
    clearResumeInvestigation(scopeUni, scopeUser)
    setResumeTick((t) => t + 1)
  }

  const reload = () => {
    setIsLoading(true)
    setReloadTick((t) => t + 1)
  }

  const updateParams = (
    updates: Record<string, string | null>,
    pushHistory = false
  ) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('lens')
        for (const [key, val] of Object.entries(updates)) {
          if (val === null || val === '') {
            next.delete(key)
          } else {
            next.set(key, val)
          }
        }
        return next
      },
      { replace: !pushHistory }
    )
  }

  const error = !rangeValid
    ? 'Invalid reporting date range: start date must be on or before end date.'
    : fetchError

  return {
    data,
    isLoading: rangeValid ? isLoading : false,
    error,
    reload,
    view,
    setView: (next: DashboardView) =>
      updateParams(
        {
          view: next === 'overview' ? null : next,
          stage: next === 'decision' ? decisionStage : null,
        },
        true
      ),
    decisionStage,
    decisionFindingId,
    openDecisionMode: (findingId: string, stage: DecisionStage = 'discover') => {
      const targetFinding =
        data?.priority_findings.find((f) => f.id === findingId) ?? null
      const targetDept =
        targetFinding?.affected_department_ids[0] ?? departmentId
      startNewJourney({
        finding_id: findingId,
        department_id: targetDept,
        evidence_ids: targetFinding?.evidence_ids ?? [],
        start_date: startDate,
        end_date: endDate,
      })
      updateParams(
        {
          view: 'decision',
          df: findingId,
          dept: targetDept,
          stage,
          simulation_id: null,
          intervention_id: null,
          task_id: null,
          outcome_id: null,
          strategy: null,
          scenario: null,
        },
        true
      )
    },
    setDecisionStage: (stage: DecisionStage, findingId?: string) =>
      updateParams(
        {
          view: 'decision',
          stage,
          ...(findingId ? { df: findingId } : {}),
        },
        true
      ),
    demandTab,
    setDemandTab: (next: DemandSubTab) =>
      updateParams({ view: 'demand', tab: next === 'trend' ? null : next }),
    coordinationTab,
    setCoordinationTab: (next: CoordinationSubTab) =>
      updateParams({
        view: 'coordination',
        ctab: next === 'network' ? null : next,
      }),
    departmentId,
    setDepartmentId: (next: string) => updateParams({ dept: next }),
    startDate,
    endDate,
    setDateRange: (next: { startDate: string; endDate: string }) => {
      setIsLoading(true)
      updateParams({ start: next.startDate, end: next.endDate })
    },
    selectedFindingId,
    setSelectedFindingId: (next: string | null) =>
      updateParams({ finding: next }, true),
    savedInvestigation,
    resumeSavedInvestigation: () => {
      if (!savedInvestigation) return
      updateDecisionContext({
        finding_id: savedInvestigation.findingId,
        department_id: savedInvestigation.departmentId,
        start_date: savedInvestigation.startDate,
        end_date: savedInvestigation.endDate,
        simulation_id: savedInvestigation.simulationId ?? null,
        intervention_id: savedInvestigation.interventionId ?? null,
        task_id: savedInvestigation.taskId ?? null,
        outcome_id: savedInvestigation.outcomeId ?? null,
        strategy: savedInvestigation.strategy ?? null,
        scenario: savedInvestigation.scenario ?? null,
        reviewed_stages: savedInvestigation.reviewedStages ?? {},
      })
      updateParams(
        {
          view: 'decision',
          df: savedInvestigation.findingId,
          stage: savedInvestigation.stage,
          dept: savedInvestigation.departmentId,
          start: savedInvestigation.startDate,
          end: savedInvestigation.endDate,
        },
        true
      )
    },
    dismissResume,
  }
}
