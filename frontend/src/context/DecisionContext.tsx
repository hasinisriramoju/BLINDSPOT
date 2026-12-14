import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useAuth } from '@/hooks/useAuth'
import {
  DecisionContext,
  type DecisionContextValue,
  type ReviewableStage,
  type SharedDecisionContextState,
} from '@/context/decisionContextObject'
import { buildModuleContextLink } from '@/modules/dashboard/utils/contextLinks'

const DEFAULT_CONTEXT: SharedDecisionContextState = {
  finding_id: 'F001',
  department_id: 'D001',
  evidence_ids: [],
  start_date: '2026-11-10',
  end_date: '2026-12-09',
  strategy: null,
  scenario: null,
  simulation_id: null,
  intervention_id: null,
  task_id: null,
  outcome_id: null,
  reviewed_stages: {},
  updated_at: null,
}

function getStorageKey(universityId: string, userId: string): string {
  return `blindspot.decision_context.v1:${universityId}:${userId}`
}

function loadStoredContext(
  universityId: string,
  userId: string
): SharedDecisionContextState {
  if (typeof window === 'undefined') return DEFAULT_CONTEXT
  try {
    const raw = window.localStorage.getItem(getStorageKey(universityId, userId))
    if (!raw) return DEFAULT_CONTEXT
    const parsed = JSON.parse(raw) as Partial<SharedDecisionContextState>
    if (!parsed || typeof parsed !== 'object') return DEFAULT_CONTEXT
    return {
      ...DEFAULT_CONTEXT,
      ...parsed,
      reviewed_stages:
        parsed.reviewed_stages && typeof parsed.reviewed_stages === 'object'
          ? {
              discover: Boolean(parsed.reviewed_stages.discover),
              validate: Boolean(parsed.reviewed_stages.validate),
              understand: Boolean(parsed.reviewed_stages.understand),
            }
          : {},
      evidence_ids: Array.isArray(parsed.evidence_ids)
        ? parsed.evidence_ids.filter((x): x is string => typeof x === 'string')
        : [],
    }
  } catch {
    return DEFAULT_CONTEXT
  }
}

function saveStoredContext(
  universityId: string,
  userId: string,
  value: SharedDecisionContextState
): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      getStorageKey(universityId, userId),
      JSON.stringify(value)
    )
  } catch {
    // Storage quota failures must never break navigation
  }
}

export function DecisionProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const uniId = user?.university_id || 'UNI001'
  const userId = user?.user_id || 'U-DIR-001'

  const [context, setContext] = useState<SharedDecisionContextState>(() =>
    loadStoredContext(uniId, userId)
  )

  useEffect(() => {
    saveStoredContext(uniId, userId, context)
  }, [uniId, userId, context])

  const setDecisionScope = useCallback(
    (updates: {
      finding_id?: string | null
      department_id?: string | null
      evidence_ids?: string[]
      start_date?: string | null
      end_date?: string | null
    }) => {
      setContext((prev) => {
        const nextFinding =
          updates.finding_id !== undefined
            ? updates.finding_id || ''
            : prev.finding_id
        const nextDept =
          updates.department_id !== undefined
            ? updates.department_id || ''
            : prev.department_id
        const nextStart = updates.start_date || prev.start_date
        const nextEnd = updates.end_date || prev.end_date

        const upstreamChanged =
          (updates.finding_id !== undefined && nextFinding !== prev.finding_id) ||
          (updates.department_id !== undefined && nextDept !== prev.department_id) ||
          (updates.start_date !== undefined && nextStart !== prev.start_date) ||
          (updates.end_date !== undefined && nextEnd !== prev.end_date)

        return {
          ...prev,
          finding_id: nextFinding,
          department_id: nextDept,
          start_date: nextStart,
          end_date: nextEnd,
          evidence_ids:
            updates.evidence_ids !== undefined
              ? updates.evidence_ids
              : upstreamChanged
              ? []
              : prev.evidence_ids,
          reviewed_stages: upstreamChanged ? {} : prev.reviewed_stages,
          strategy: upstreamChanged ? null : prev.strategy,
          scenario: upstreamChanged ? null : prev.scenario,
          simulation_id: upstreamChanged ? null : prev.simulation_id,
          intervention_id: upstreamChanged ? null : prev.intervention_id,
          task_id: upstreamChanged ? null : prev.task_id,
          outcome_id: upstreamChanged ? null : prev.outcome_id,
          updated_at: new Date().toISOString(),
        }
      })
    },
    []
  )

  const startNewJourney = useCallback(
    (scope: {
      finding_id: string
      department_id: string
      evidence_ids?: string[]
      start_date?: string | null
      end_date?: string | null
    }) => {
      setContext((prev) => ({
        ...DEFAULT_CONTEXT,
        finding_id: scope.finding_id,
        department_id: scope.department_id,
        evidence_ids: scope.evidence_ids ?? [],
        start_date: scope.start_date || prev.start_date,
        end_date: scope.end_date || prev.end_date,
        reviewed_stages: {},
        updated_at: new Date().toISOString(),
      }))
    },
    []
  )

  const markStageReviewed = useCallback((stage: ReviewableStage) => {
    setContext((prev) => {
      if (prev.reviewed_stages?.[stage]) return prev
      return {
        ...prev,
        reviewed_stages: {
          ...prev.reviewed_stages,
          [stage]: true,
        },
        updated_at: new Date().toISOString(),
      }
    })
  }, [])

  const updateDecisionContext = useCallback(
    (patch: Partial<SharedDecisionContextState>) => {
      setContext((prev) => {
        const nextFinding =
          patch.finding_id !== undefined ? patch.finding_id : prev.finding_id
        const nextDept =
          patch.department_id !== undefined
            ? patch.department_id
            : prev.department_id
        const upstreamChanged =
          nextFinding !== prev.finding_id || nextDept !== prev.department_id

        if (upstreamChanged) {
          return {
            ...prev,
            evidence_ids: [],
            reviewed_stages: {},
            strategy: null,
            scenario: null,
            simulation_id: null,
            intervention_id: null,
            task_id: null,
            outcome_id: null,
            ...patch,
            updated_at: new Date().toISOString(),
          }
        }

        return {
          ...prev,
          ...patch,
          updated_at: new Date().toISOString(),
        }
      })
    },
    []
  )

  const syncFromSearchParams = useCallback((params: URLSearchParams) => {
    const pFinding =
      params.get('finding_id') ?? params.get('df') ?? params.get('finding')
    const pDept = params.get('department_id') ?? params.get('dept')
    const pStart = params.get('start_date') ?? params.get('start')
    const pEnd = params.get('end_date') ?? params.get('end')
    const pSim = params.get('simulation_id')
    const pInv = params.get('intervention_id')
    const pTask = params.get('task_id')
    const pOut = params.get('outcome_id')
    const pStrategy = params.get('strategy')
    const pScenario = params.get('scenario')
    const pEvidence = params.get('evidence_ids') ?? params.get('evidence_id')

    if (
      !pFinding &&
      !pDept &&
      !pStart &&
      !pEnd &&
      !pSim &&
      !pInv &&
      !pTask &&
      !pOut &&
      !pStrategy &&
      !pScenario &&
      !pEvidence
    ) {
      return
    }

    setContext((prev) => {
      const nextFinding = pFinding ?? prev.finding_id
      const nextDept = pDept ?? prev.department_id
      const nextStart = pStart ?? prev.start_date
      const nextEnd = pEnd ?? prev.end_date
      const upstreamChanged =
        (pFinding !== null && nextFinding !== prev.finding_id) ||
        (pDept !== null && nextDept !== prev.department_id) ||
        (pStart !== null && nextStart !== prev.start_date) ||
        (pEnd !== null && nextEnd !== prev.end_date)

      const next: SharedDecisionContextState = {
        ...prev,
        finding_id: nextFinding,
        department_id: nextDept,
        start_date: nextStart,
        end_date: nextEnd,
        reviewed_stages: upstreamChanged ? {} : prev.reviewed_stages,
        evidence_ids: pEvidence
          ? pEvidence
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : upstreamChanged
          ? []
          : prev.evidence_ids,
        strategy: pStrategy ?? (upstreamChanged ? null : prev.strategy),
        scenario: pScenario ?? (upstreamChanged ? null : prev.scenario),
        simulation_id: pSim ?? (upstreamChanged ? null : prev.simulation_id),
        intervention_id:
          pInv ?? (upstreamChanged ? null : prev.intervention_id),
        task_id: pTask ?? (upstreamChanged ? null : prev.task_id),
        outcome_id: pOut ?? (upstreamChanged ? null : prev.outcome_id),
        updated_at: new Date().toISOString(),
      }

      if (
        next.finding_id === prev.finding_id &&
        next.department_id === prev.department_id &&
        next.start_date === prev.start_date &&
        next.end_date === prev.end_date &&
        next.strategy === prev.strategy &&
        next.scenario === prev.scenario &&
        next.simulation_id === prev.simulation_id &&
        next.intervention_id === prev.intervention_id &&
        next.task_id === prev.task_id &&
        next.outcome_id === prev.outcome_id &&
        next.evidence_ids.join(',') === prev.evidence_ids.join(',')
      ) {
        return prev
      }
      return next
    })
  }, [])

  const buildContextLink = useCallback(
    (
      basePath: string,
      overrides?: Partial<Record<string, string | null | undefined>>
    ) => {
      return buildModuleContextLink(basePath, {
        finding_id: context.finding_id || null,
        department_id: context.department_id || null,
        evidence_ids:
          context.evidence_ids.length > 0
            ? context.evidence_ids.join(',')
            : null,
        start_date: context.start_date,
        end_date: context.end_date,
        strategy: context.strategy,
        scenario: context.scenario,
        simulation_id: context.simulation_id,
        intervention_id: context.intervention_id,
        task_id: context.task_id,
        outcome_id: context.outcome_id,
        ...overrides,
      })
    },
    [context]
  )

  const resetDecisionContext = useCallback(() => {
    setContext(DEFAULT_CONTEXT)
  }, [])

  const value = useMemo<DecisionContextValue>(
    () => ({
      context,
      setDecisionScope,
      startNewJourney,
      markStageReviewed,
      updateDecisionContext,
      syncFromSearchParams,
      buildContextLink,
      resetDecisionContext,
    }),
    [
      context,
      setDecisionScope,
      startNewJourney,
      markStageReviewed,
      updateDecisionContext,
      syncFromSearchParams,
      buildContextLink,
      resetDecisionContext,
    ]
  )

  return (
    <DecisionContext.Provider value={value}>
      {children}
    </DecisionContext.Provider>
  )
}
