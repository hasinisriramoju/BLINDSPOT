export interface Department {
  id: string
  name: string
}

export type Confidence = 'low' | 'moderate' | 'high'

export interface DemandFinding {
  finding_id: string
  department_id: string
  title: string
  visible_referrals: number
  abandoned_attempts: number
  anonymous_reports: number
  unknown_demand: number | null
  confidence: Confidence
  evidence_ids: string[]
  synthetic: boolean
}

export interface Capacity {
  department_id: string
  weekly_capacity: number
  productive_hours: number
  administrative_hours: number
  current_wait_days: number
  synthetic: boolean
}

export interface Simulation {
  simulation_id: string
  finding_id: string
  department_id: string
  strategy: string
  projected_weekly_capacity: number
  projected_wait_days: number
  estimated_cost: string
  feasible: boolean
  assumptions: string[]
  synthetic: boolean
}

export interface Intervention {
  intervention_id: string
  simulation_id: string
  finding_id: string
  department_id: string
  task_id: string
  status: 'approved'
}

export type TaskStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'cancelled'

export interface Task {
  task_id: string
  intervention_id: string
  department_id: string
  title: string
  status: TaskStatus
  due_date: string
}

export interface Recovery {
  outcome_id: string
  intervention_id: string
  finding_id: string
  before_wait_days: number
  after_wait_days: number | null
  before_abandoned_attempts: number
  after_abandoned_attempts: number | null
  verification_status:
    | 'pending'
    | 'improved'
    | 'no_improvement'
    | 'worsened'
  synthetic: boolean
}
