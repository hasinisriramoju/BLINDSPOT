import api from '@/services/api'

export interface SimulationCandidate {
  simulation_id: string
  finding_id: string
  department_id: string
  strategy: string
  scenario?: string | null
  projected_weekly_capacity: number
  projected_wait_days: number
  projected_backlog?: number | null
  estimated_cost: string
  feasible: boolean
  operationally_verified?: boolean
  within_budget?: boolean | null
  recovery_cost_unknown?: boolean
  assumptions: string[]
  inputs?: Record<string, unknown> | null
  outputs?: Record<string, unknown> | null
  already_approved: boolean
  is_fixture?: boolean
  synthetic: boolean
}

export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled'

export interface InstitutionalTaskItem {
  task_id: string
  intervention_id: string
  department_id: string
  department_name?: string
  title: string
  status: TaskStatus
  due_date: string
  finding_id: string
  simulation_id: string
  external_ticket_number: string
  integration_mode: 'MOCK_SERVICENOW' | 'SERVICENOW_LIVE' | string
  approved_by?: string
  approval_notes?: string | null
  scenario_id?: string | null
  synthetic: boolean
}

export type VerificationStatus =
  | 'pending'
  | 'improved'
  | 'no_improvement'
  | 'worsened'
  | 'review_required'

export interface RecoveryOutcomeItem {
  outcome_id: string
  intervention_id: string
  finding_id: string
  simulation_id: string
  task_id: string
  task_status: TaskStatus
  external_ticket_number?: string | null
  department_id: string
  department_name?: string
  strategy: string
  before_wait_days: number | null
  projected_wait_days: number | null
  after_wait_days: number | null
  before_abandoned_attempts: number | null
  after_abandoned_attempts: number | null
  before_booking_attempts?: number | null
  after_booking_attempts?: number | null
  projected_weekly_capacity?: number | null
  before_period: string
  after_period: string
  period_comparable?: boolean
  period_comparison_note?: string
  scenario_id?: string | null
  verification_status: VerificationStatus
  reassessment_required: boolean
  review_notes?: string | null
  synthetic: boolean
}

export async function fetchSimulations(departmentId?: string): Promise<SimulationCandidate[]> {
  const { data } = await api.get<SimulationCandidate[]>('/simulations', {
    params: departmentId ? { department_id: departmentId } : undefined,
  })
  return data
}

export async function approveIntervention(payload: {
  simulation_id: string
  due_date?: string
  title?: string
  approval_notes?: string
}) {
  const { data } = await api.post('/interventions/approve', payload)
  return data
}

export async function fetchTasks(params?: {
  department_id?: string
  status?: string
  scenario_id?: string
}): Promise<InstitutionalTaskItem[]> {
  const { data } = await api.get<InstitutionalTaskItem[]>('/tasks', { params })
  return data
}

export async function updateTaskStatus(
  taskId: string,
  status: TaskStatus,
  due_date?: string
): Promise<InstitutionalTaskItem> {
  const { data } = await api.patch<InstitutionalTaskItem>(
    `/tasks/${encodeURIComponent(taskId)}`,
    { status, due_date }
  )
  return data
}

export async function fetchRecoveryOutcomes(params?: {
  department_id?: string
  scenario_id?: string
}): Promise<RecoveryOutcomeItem[]> {
  const { data } = await api.get<RecoveryOutcomeItem[]>('/recovery', { params })
  return data
}

export async function reassessRecoveryOutcome(
  outcomeId: string,
  payload: {
    review_notes: string
    trigger_reassessment: boolean
    after_wait_days?: number | null
    after_abandoned_attempts?: number | null
  }
) {
  const { data } = await api.post(
    `/recovery/${encodeURIComponent(outcomeId)}/reassess`,
    payload
  )
  return data
}