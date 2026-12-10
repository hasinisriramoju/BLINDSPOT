import type { DecisionStage } from '@/modules/dashboard/hooks/useDashboardData'
import type { Finding } from '@/types'

export interface ResumeInvestigationRecord {
  findingId: string
  findingTitle: string
  departmentId: string
  stage: DecisionStage
  startDate: string
  endDate: string
  updatedAt: string
}

const VALID_STAGES = new Set<DecisionStage>([
  'discover',
  'validate',
  'understand',
  'simulate',
  'approve',
  'verify',
])

function buildStorageKey(universityId: string, userId: string): string {
  return `blindspot_resume_${universityId}_${userId}`
}

export function saveResumeInvestigation(
  universityId: string,
  userId: string,
  record: ResumeInvestigationRecord
): void {
  try {
    window.sessionStorage.setItem(
      buildStorageKey(universityId, userId),
      JSON.stringify(record)
    )
  } catch {
    // Ignore storage unavailability
  }
}

export function loadResumeInvestigation(
  universityId: string,
  userId: string,
  validFindings: Finding[]
): ResumeInvestigationRecord | null {
  try {
    const raw = window.sessionStorage.getItem(
      buildStorageKey(universityId, userId)
    )
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<ResumeInvestigationRecord>
    if (
      !parsed.findingId ||
      !parsed.stage ||
      !VALID_STAGES.has(parsed.stage)
    ) {
      return null
    }
    const matching = validFindings.find((f) => f.id === parsed.findingId)
    if (!matching) {
      return null
    }
    return {
      findingId: matching.id,
      findingTitle: matching.title,
      departmentId: parsed.departmentId || 'D001',
      stage: parsed.stage,
      startDate: parsed.startDate || '2026-11-10',
      endDate: parsed.endDate || '2026-12-09',
      updatedAt: parsed.updatedAt || '',
    }
  } catch {
    return null
  }
}

export function clearResumeInvestigation(
  universityId: string,
  userId: string
): void {
  try {
    window.sessionStorage.removeItem(buildStorageKey(universityId, userId))
  } catch {
    // Ignore storage unavailability
  }
}
