export interface Department {
  id: string;
  name: string;
}

export interface WeeklyWorkload {
  week_start: string;
  scheduled_hours: number;
  productive_hours: number;
  administrative_hours: number;
  other_hours: number;
  unavailable_hours: number;
}

export interface DepartmentEffort {
  department_id: string;
  week_start: string;

  scheduled_hours: number;
  productive_hours: number;
  administrative_hours: number;
  other_hours: number;
  unavailable_hours: number;

  productive_percentage: number | null;
  administrative_percentage: number | null;

  weekly_capacity: number;
  current_wait_days: number | null;
  backlog_requests: number | null;
  appointment_minutes: number | null;

  recoverable_hours: number | null;
  potential_additional_slots: number | null;

  workload_trend: WeeklyWorkload[];

  handoff_count: number | null;
  duplicate_task_count: number | null;
  handoff_delay_hours: number | null;

  assumptions: string[];
  synthetic: boolean;
}