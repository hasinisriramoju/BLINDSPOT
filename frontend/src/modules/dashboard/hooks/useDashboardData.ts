import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { isValidDateRange } from '@/lib/validation'
import { extractApiError, fetchDashboard } from '@/services/api'
import type { DashboardResponse } from '@/types'
import type { InstitutionalLens } from '@/modules/dashboard/utils/formatters'

export type DashboardView =
  | 'overview'
  | 'demand'
  | 'coordination'
  | 'access'
  | 'findings'
  | 'actions'
  | 'outcomes'

export type DemandSubTab = 'trend' | 'iceberg' | 'coverage' | 'metrics'
export type CoordinationSubTab = 'network' | 'table'

const DEFAULT_START = '2026-11-10'
const DEFAULT_END = '2026-12-09'
const DEFAULT_DEPT = 'D001'

function parseView(value: string | null): DashboardView {
  if (
    value === 'demand' ||
    value === 'coordination' ||
    value === 'access' ||
    value === 'findings' ||
    value === 'actions' ||
    value === 'outcomes'
  ) {
    return value
  }
  // Support legacy ?lens= links cleanly
  return 'overview'
}

function parseDemandTab(value: string | null): DemandSubTab {
  if (value === 'iceberg' || value === 'coverage' || value === 'metrics') {
    return value
  }
  return 'trend'
}

function parseCoordinationTab(value: string | null): CoordinationSubTab {
  return value === 'table' ? 'table' : 'network'
}

export function viewToLens(view: DashboardView): InstitutionalLens {
  if (view === 'coordination') return 'fragmentation'
  if (view === 'access') return 'access'
  return 'demand'
}

export function useDashboardData() {
  const [searchParams, setSearchParams] = useSearchParams()

  const rawView = searchParams.get('view')
  const legacyLens = searchParams.get('lens')
  const view: DashboardView = rawView
    ? parseView(rawView)
    : legacyLens === 'fragmentation'
    ? 'coordination'
    : legacyLens === 'access'
    ? 'access'
    : 'overview'

  const demandTab = parseDemandTab(searchParams.get('tab'))
  const coordinationTab = parseCoordinationTab(searchParams.get('ctab'))
  const departmentId = searchParams.get('dept') || DEFAULT_DEPT
  const startDate = searchParams.get('start') || DEFAULT_START
  const endDate = searchParams.get('end') || DEFAULT_END
  const selectedFindingId = searchParams.get('finding')

  const [data, setData] = useState<DashboardResponse | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState<number>(0)

  const rangeValid = isValidDateRange(startDate, endDate)

  useEffect(() => {
    if (!rangeValid) return
    let active = true

    fetchDashboard({
      department_id: departmentId,
      start_date: startDate,
      end_date: endDate,
    })
      .then((response) => {
        if (!active) return
        setData(response)
        setFetchError(null)
      })
      .catch((err) => {
        if (!active) return
        setData(null)
        setFetchError(extractApiError(err).detail)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [departmentId, startDate, endDate, rangeValid, reloadTick])

  const reload = () => {
    setIsLoading(true)
    setReloadTick((t) => t + 1)
  }

  const updateParams = (
    updates: Record<string, string | null>,
    pushHistory = false
  ) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('lens')
        for (const [key, val] of Object.entries(updates)) {
          if (val === null || val === '') {
            next.delete(key)
          } else {
            next.set(key, val)
          }
        }
        return next
      },
      { replace: !pushHistory }
    )
  }

  const error = !rangeValid
    ? 'Invalid reporting date range: start date must be on or before end date.'
    : fetchError

  return {
    data,
    isLoading: rangeValid ? isLoading : false,
    error,
    reload,
    view,
    setView: (next: DashboardView) =>
      updateParams({ view: next === 'overview' ? null : next }, true),
    demandTab,
    setDemandTab: (next: DemandSubTab) =>
      updateParams({ view: 'demand', tab: next === 'trend' ? null : next }),
    coordinationTab,
    setCoordinationTab: (next: CoordinationSubTab) =>
      updateParams({
        view: 'coordination',
        ctab: next === 'network' ? null : next,
      }),
    departmentId,
    setDepartmentId: (next: string) => updateParams({ dept: next }),
    startDate,
    endDate,
    setDateRange: (next: { startDate: string; endDate: string }) => {
      setIsLoading(true)
      updateParams({ start: next.startDate, end: next.endDate })
    },
    selectedFindingId,
    setSelectedFindingId: (next: string | null) =>
      updateParams({ finding: next }, true),
  }
}
