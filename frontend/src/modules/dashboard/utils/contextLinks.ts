export interface ModuleContextParams {
  finding_id?: string | null
  department_id?: string | null
  evidence_id?: string | null
  evidence_ids?: string | null
  strategy?: string | null
  scenario?: string | null
  simulation_id?: string | null
  intervention_id?: string | null
  task_id?: string | null
  outcome_id?: string | null
  start_date?: string | null
  end_date?: string | null
}

/**
 * Build a context-preserving URL for cross-module navigation using agreed
 * pseudonymous identifiers only (never student PII or secrets).
 */
export function buildModuleContextLink(
  basePath: string,
  context: ModuleContextParams
): string {
  const params = new URLSearchParams()
  const entries: [keyof ModuleContextParams, string | null | undefined][] = [
    ['finding_id', context.finding_id],
    ['department_id', context.department_id],
    ['evidence_id', context.evidence_id],
    ['evidence_ids', context.evidence_ids],
    ['strategy', context.strategy],
    ['scenario', context.scenario],
    ['simulation_id', context.simulation_id],
    ['intervention_id', context.intervention_id],
    ['task_id', context.task_id],
    ['outcome_id', context.outcome_id],
    ['start_date', context.start_date],
    ['end_date', context.end_date],
  ]

  for (const [key, val] of entries) {
    if (val && val.trim()) {
      params.set(key, val.trim())
    }
  }

  const query = params.toString()
  return query ? `${basePath}?${query}` : basePath
}
