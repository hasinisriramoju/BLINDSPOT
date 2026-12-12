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

/* ── Shared Platform, Evidence & Auth Types (Member 1) ───────────────────── */

export type EvidenceClassification =
  | 'observed'
  | 'estimated'
  | 'possible'
  | 'unknown'

export type DataMode = 'synthetic' | 'projected' | 'observed' | 'mock'

export type PriorityLevel = 'low' | 'medium' | 'high'

export interface EvidenceDetailItem {
  evidence_id: string
  source: string
  metric: string
  value: number | null
  unit: string
  period_start: string
  period_end: string
  classification: EvidenceClassification
  confidence: Confidence
  notes?: string
  synthetic: boolean
}

export interface AuthUser {
  user_id: string
  name: string
  role: string
  university_id: string
  auth_mode: string
}

export interface AuthStatus {
  auth_required: boolean
  allow_demo_login: boolean
}

export interface LoginResponse {
  access_token: string
  token_type: string
  expires_in?: number
  user: AuthUser
}

export interface BaselineSummary {
  university: {
    id: string
    name: string
    total_students: number
    synthetic: boolean
  }
  baseline: {
    reporting_period_days: number
    previous_referrals: number
    current_referrals: number
    referral_increase_percent: number
    department_count: number
    typical_wait_days: number
    abandoned_booking_attempts: number
    anonymous_unmet_need_reports: number
    unknown_demand: number | null
    weekly_appointment_capacity: number
  }
}

export interface ApiErrorPayload {
  detail: string
  code: string
  status: number
}

/* ── Canonical Dashboard & Cross-Module Integration Contracts ────────────── */

export type ProblemType =
  | 'rising_demand'
  | 'department_fragmentation'
  | 'appointment_delay'

export type Priority = PriorityLevel

export interface Metric {
  value: number | null
  unit: string
  source: string
  evidence_status: EvidenceClassification
  period_start: string
  period_end: string
  sample_size: number | null
  updated_at: string
  assumptions?: string
}

export interface FindingEvidence {
  evidence_id: string
  finding_id: string
  source: string
  summary: string
  period_start: string
  period_end: string
  classification: EvidenceClassification
  confidence: Confidence
  synthetic: boolean
}

export interface FindingInvestigationDetail {
  what_is_known: string[]
  what_is_estimated: string[]
  what_remains_unknown: string[]
  calculation: string
  assumptions: string[]
  limitations: string[]
  recommended_action: string
}

export interface Finding {
  id: string
  university_id: string
  title: string
  description: string
  problem_type: ProblemType
  evidence_status: EvidenceClassification
  confidence: Confidence
  priority: Priority
  affected_department_ids: string[]
  evidence_ids: string[]
  metrics: Record<string, number | null>
  target_route: string
  created_at: string
  synthetic: boolean
  why_attention_needed?: string | null
  investigation?: FindingInvestigationDetail | null
}

export interface WeeklyDemandPoint {
  week_start: string
  week_label: string
  incoming_referrals: number
  booking_attempts: number
  abandoned_attempts: number
  weekly_capacity: number
  capacity_shortage: number
  synthetic: boolean
}

export interface DepartmentSummary {
  department_id: string
  department_name: string
  referral_count?: number | null
  handoff_count?: number | null
  weekly_capacity: number | null
  productive_hours: number | null
  administrative_hours: number | null
  current_wait_days: number | null
  backlog_requests: number | null
  survey_responses: number | null
  survey_invited: number | null
  survey_response_rate: number | null
  reported_unmet_need: number | null
  privacy_suppressed: boolean
  evidence_status: EvidenceClassification
}

export interface DemandSummary {
  visible_referrals_current: number
  visible_referrals_previous: number
  referral_growth_percent: number | null
  abandoned_booking_attempts: number
  pending_booking_attempts: number
  anonymous_reports: number
  unknown_demand: number | null
  survey_tsc_percent: number | null
  survey_udr_percent: number | null
  survey_udm_percent: number | null
  survey_sample_size: number | null
  survey_invited?: number | null
  survey_reported_unmet_need?: number | null
  survey_response_rate_percent?: number | null
  evidence_status: EvidenceClassification
}

export interface EffortSummary {
  department_id: string
  productive_hours_per_week: number | null
  administrative_hours_per_week: number | null
  recoverable_admin_hours: number | null
  hei_score: number | null
  evidence_status: EvidenceClassification
}

export interface SimulationInput {
  finding_id: string
  department_id: string
  current_backlog: number
  weekly_demand: number
  weekly_capacity: number
  verified_unmet_demand: number
  recovery_rate: number
  simulation_weeks: number
  recoverable_counsellor_hours: number
  appointment_duration_minutes: number
  additional_weekly_slots: number
}

export interface SimulationResult {
  simulation_id: string
  baseline_backlog: number
  projected_backlog: number
  recovered_demand: number
  projected_weekly_capacity: number
  projected_average_weekly_demand: number
  capacity_balance: number
  feasibility:
    | 'feasible'
    | 'constrained'
    | 'infeasible'
    | 'insufficient_evidence'
  assumptions: string[]
  warnings: string[]
  synthetic: boolean
}

export interface ActionTicket {
  id: string
  finding_id: string
  simulation_id: string
  title: string
  description: string
  owner_department_id: string
  approved_by: string
  status:
    | 'assigned'
    | 'in_progress'
    | 'implemented'
    | 'under_evaluation'
    | 'closed'
    | 'reassessment_required'
  due_date: string
  expected_outcomes: Record<string, number>
  external_ticket_id?: string
  integration_mode: 'mock' | 'live'
  created_at: string
}

export interface OutcomeSummary {
  total_outcomes: number
  improved_count: number
  no_improvement_count: number
  worsened_count: number
  pending_count: number
  latest_outcomes: Recovery[]
}

export interface ModuleAvailability {
  demand_module: boolean
  effort_module: boolean
  simulator_module: boolean
  ticketing_module: boolean
  recovery_module: boolean
}

export interface DashboardResponse {
  university: BaselineSummary['university']
  data_mode: DataMode
  reporting_period: {
    start_date: string
    end_date: string
    previous_start_date: string
    previous_end_date: string
    days: number
  }
  last_data_update: string
  official_scenario: {
    referral_increase_percent: number
    department_count: number
    typical_wait_days: number
  }
  primary_metrics: {
    referral_growth: Metric
    fragmented_departments: Metric
    typical_first_appointment_wait: Metric
    active_waiting_list: Metric
    abandoned_booking_attempts: Metric
    weekly_appointment_capacity: Metric
    unknown_demand: Metric
  }
  demand_summary: DemandSummary
  effort_summary: EffortSummary
  weekly_capacity_shortage: Metric
  recoverable_staff_hours: Metric
  historical_trend: WeeklyDemandPoint[]
  priority_findings: Finding[]
  evidence_metadata: EvidenceDetailItem[]
  department_summaries: DepartmentSummary[]
  simulations?: Array<{
    simulation_id?: string
    finding_id?: string
    department_id?: string
    strategy?: string
    projected_weekly_capacity?: number
    projected_wait_days?: number
    feasible?: boolean
    assumptions?: string[]
  }>
  action_summaries: {
    total_tasks: number
    pending_tasks: number
    in_progress_tasks: number
    completed_tasks: number
    tasks: Array<
      Task & {
        finding_id?: string
        simulation_id?: string
        external_ticket_id?: string | null
        integration_mode?: 'mock' | 'live'
        outcome_review_date?: string | null
      }
    >
  }
  outcome_summaries: OutcomeSummary
  warnings: string[]
  module_availability: ModuleAvailability
}

export type ErrorResponse = ApiErrorPayload
