import type { DepartmentSummary, ProblemType } from '@/types'

export type InstitutionalLens = 'demand' | 'fragmentation' | 'access'

export interface PeriodPreset {
  id: string
  label: string
  startDate: string
  endDate: string
}

export const REPORTING_PERIOD_PRESETS: PeriodPreset[] = [
  {
    id: 'current_30d',
    label: 'Current 30d (Nov 10 – Dec 9)',
    startDate: '2026-11-10',
    endDate: '2026-12-09',
  },
  {
    id: 'first_14d',
    label: 'First 14d (Nov 10 – Nov 23)',
    startDate: '2026-11-10',
    endDate: '2026-11-23',
  },
  {
    id: 'previous_30d',
    label: 'Previous 30d (Oct 11 – Nov 9)',
    startDate: '2026-10-11',
    endDate: '2026-11-09',
  },
]

export function formatMetricValue(
  value: number | null | undefined,
  suffix = '',
  fallback = 'N/A'
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return fallback
  }
  return suffix ? `${value}${suffix}` : String(value)
}

export function formatCapacityPressure(
  weeklyDemand: number | null | undefined,
  weeklyCapacity: number | null | undefined
): string {
  if (
    weeklyDemand === null ||
    weeklyDemand === undefined ||
    weeklyCapacity === null ||
    weeklyCapacity === undefined ||
    weeklyCapacity <= 0
  ) {
    return 'N/A (unavailable capacity)'
  }
  return `${(weeklyDemand / weeklyCapacity).toFixed(2)}x`
}

export function formatProblemLabel(problem: ProblemType): string {
  switch (problem) {
    case 'rising_demand':
      return '+40% referral growth'
    case 'department_fragmentation':
      return '12 fragmented departments'
    case 'appointment_delay':
      return '21-day appointment wait'
  }
}

export type DeptSortField =
  | 'department_id'
  | 'department_name'
  | 'weekly_capacity'
  | 'current_wait_days'
  | 'backlog_requests'

export function sortDepartments(
  rows: DepartmentSummary[],
  field: DeptSortField,
  direction: 'asc' | 'desc'
): DepartmentSummary[] {
  const factor = direction === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const valA = a[field]
    const valB = b[field]
    if (valA === null && valB === null) return 0
    if (valA === null) return 1
    if (valB === null) return -1
    if (typeof valA === 'string' && typeof valB === 'string') {
      return valA.localeCompare(valB) * factor
    }
    return ((Number(valA) || 0) - (Number(valB) || 0)) * factor
  })
}
