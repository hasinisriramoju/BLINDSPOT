import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/utils'

interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger'
}

export function Button({
  variant = 'primary',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2',
        'rounded-lg px-4 py-2.5 text-sm font-medium',
        'transition-colors disabled:opacity-50',
        variant === 'primary' &&
          'bg-accent text-white hover:bg-accent/90',
        variant === 'secondary' &&
          'border border-border bg-surface hover:bg-background',
        variant === 'danger' &&
          'bg-danger text-white hover:bg-danger/90',
        className
      )}
      {...props}
    />
  )
}
