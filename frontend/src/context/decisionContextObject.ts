import { createContext } from 'react'

export type ReviewableStage = 'discover' | 'validate' | 'understand'

export interface SharedDecisionContextState {
  finding_id: string
  department_id: string
  evidence_ids: string[]
  start_date: string
  end_date: string
  strategy: string | null
  scenario: string | null
  simulation_id: string | null
  intervention_id: string | null
  task_id: string | null
  outcome_id: string | null
  reviewed_stages: Partial<Record<ReviewableStage, boolean>>
  updated_at: string | null
}

export interface DecisionContextValue {
  context: SharedDecisionContextState
  setDecisionScope: (updates: {
    finding_id?: string | null
    department_id?: string | null
    evidence_ids?: string[]
    start_date?: string | null
    end_date?: string | null
  }) => void
  startNewJourney: (scope: {
    finding_id: string
    department_id: string
    evidence_ids?: string[]
    start_date?: string | null
    end_date?: string | null
  }) => void
  markStageReviewed: (stage: ReviewableStage) => void
  updateDecisionContext: (patch: Partial<SharedDecisionContextState>) => void
  syncFromSearchParams: (params: URLSearchParams) => void
  buildContextLink: (
    basePath: string,
    overrides?: Partial<Record<string, string | null | undefined>>
  ) => string
  resetDecisionContext: () => void
}

export const DecisionContext = createContext<DecisionContextValue | null>(null)
