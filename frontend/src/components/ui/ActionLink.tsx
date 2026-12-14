import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ActionLinkProps {
  to: string
  children: ReactNode
  variant?: 'inline' | 'button'
  className?: string
  onClick?: () => void
}

export function ActionLink({
  to,
  children,
  variant = 'inline',
  className,
  onClick,
}: ActionLinkProps) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-medium transition-colors',
        variant === 'inline' && 'text-accent hover:underline',
        variant === 'button' &&
          'rounded-lg border border-border bg-surface px-3 py-2 text-foreground hover:bg-background',
        className
      )}
    >
      <span>{children}</span>
      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
    </Link>
  )
}
