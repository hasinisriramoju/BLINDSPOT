export type Strategy =
  | "redistribute_workload"
  | "hire_additional_staff"
  | "reduce_paperwork";

export interface SimulationInput {
  department_id: string;
  strategy: Strategy;
  weekly_demand: number;
  recovered_demand: number;
  weeks: number;
}

export interface ScenarioResult {
  scenario: string;
  initial_backlog: number;
  projected_backlog: number;
  weekly_capacity: number;
  recovered_demand: number;
  backlog_history: number[];
}

export interface SimulationResult {
  department_id: string;
  strategy: Strategy;
  simulation_weeks: number;
  assumed_weekly_demand: number;
  assumed_recovered_demand: number;
  intervention_within_budget: boolean;
  scenarios: ScenarioResult[];
  assumptions: string[];
  synthetic: boolean;
}

export interface PersistedSimulation {
  simulation_id: string;
  finding_id: string;
  department_id: string;
  strategy: Strategy | string;
  projected_weekly_capacity: number;
  projected_wait_days: number | null;
  estimated_cost: "low" | "medium" | "high" | string;
  feasible: boolean;
  assumptions: string[];
  scenario: string | null;
  projected_backlog: number | null;
  operationally_verified: boolean;
  within_budget?: boolean | null;
  recovery_cost_unknown?: boolean;
  operational_review?: {
    verified?: boolean;
    reviewed_by?: string;
    reviewer_name?: string;
    reviewer_role?: string;
    reviewed_at?: string;
    verification_notes?: string;
    checks_passed?: string[];
  } | null;
  is_fixture?: boolean;
  synthetic: boolean;
}

export interface VerifySimulationInput {
  confirm_prerequisites: boolean;
  confirm_assumptions: boolean;
  verification_notes: string;
  expected_strategy?: string | null;
  expected_scenario?: string | null;
  expected_weekly_capacity?: number | null;
  expected_projected_backlog?: number | null;
}