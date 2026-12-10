import type { ReactNode } from 'react'
import { cn } from '../../lib/utils'

interface BadgeProps {
  children: ReactNode
  variant?: 'neutral' | 'success' | 'warning' | 'danger'
}

export function Badge({
  children,
  variant = 'neutral',
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex rounded-md px-2.5 py-1',
        'text-xs font-medium',
        variant === 'neutral' &&
          'bg-slate-100 text-slate-600',
        variant === 'success' &&
          'bg-green-50 text-success',
        variant === 'warning' &&
          'bg-amber-50 text-warning',
        variant === 'danger' &&
          'bg-red-50 text-danger'
      )}
    >
      {children}
    </span>
  )
}
