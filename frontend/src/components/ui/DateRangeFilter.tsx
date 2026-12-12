import { Calendar } from 'lucide-react'
import { isValidDateRange } from '@/lib/validation'

interface DateRangeFilterProps {
  startDate: string
  endDate: string
  minDate?: string
  maxDate?: string
  onChange: (next: { startDate: string; endDate: string }) => void
}

export function DateRangeFilter({
  startDate,
  endDate,
  minDate,
  maxDate,
  onChange,
}: DateRangeFilterProps) {
  const valid = isValidDateRange(startDate, endDate)

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs">
      <Calendar className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
      <label className="inline-flex items-center gap-1.5 text-muted">
        <span>From</span>
        <input
          type="date"
          value={startDate}
          min={minDate}
          max={endDate}
          onChange={(e) => onChange({ startDate: e.target.value, endDate })}
          className="rounded border border-border bg-background px-2 py-1 text-xs text-foreground"
        />
      </label>
      <label className="inline-flex items-center gap-1.5 text-muted">
        <span>To</span>
        <input
          type="date"
          value={endDate}
          min={startDate}
          max={maxDate}
          onChange={(e) => onChange({ startDate, endDate: e.target.value })}
          className="rounded border border-border bg-background px-2 py-1 text-xs text-foreground"
        />
      </label>
      {!valid && (
        <span role="alert" className="text-danger">
          Invalid date range
        </span>
      )}
    </div>
  )
}
