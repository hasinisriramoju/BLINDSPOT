export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value)
}

export function isValidDateRange(startDate: string, endDate: string): boolean {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) return false
  return startDate <= endDate
}

export function formatDisplayMetric(
  value: number | null | undefined,
  suffix = ''
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'Unknown'
  }
  return suffix ? `${value}${suffix}` : String(value)
}
