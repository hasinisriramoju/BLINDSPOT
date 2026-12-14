export interface CategoriesResponse {
  finding_id: string | null
  department_id: string
  categories: {
    confirmed_unmet_requests: number
    possible_access_friction: number
    self_reported_needs: {
      anonymous_reports_with_unmet_need: number
      survey_reported_unmet_need: number | null
      survey_responses: number | null
    }
    unknown_demand: null
    report_count: number
  }
  live_submissions: {
    total: number | null
    total_suppressed?: boolean
    by_category: Record<string, number>
  }
  confidence: 'low' | 'moderate' | 'high'
  confidence_reasons: string[]
  synthetic: boolean
}

export interface EvidenceItem {
  evidence_id: string
  department_id: string
  source: string
  metric: string
  value: number | null
  suppressed?: boolean
  suppression_note?: string
  unit: string
  period_start: string
  period_end: string
  source_record_key: string
  synthetic: boolean
  status: 'ok' | 'duplicate' | 'conflict' | 'low_coverage'
  reliability?: string
  assumptions?: string
  limitations?: string
}