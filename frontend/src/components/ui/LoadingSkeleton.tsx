import { cn } from '@/lib/utils'

interface LoadingSkeletonProps {
  rows?: number
  className?: string
}

export function LoadingSkeleton({ rows = 3, className }: LoadingSkeletonProps) {
  return (
    <div
      role="status"
      aria-label="Loading content"
      className={cn('space-y-3', className)}
    >
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="h-10 w-full animate-pulse rounded-lg bg-slate-200/70"
        />
      ))}
      <span className="sr-only">Loading...</span>
    </div>
  )
}
