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