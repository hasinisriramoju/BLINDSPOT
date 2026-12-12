import { ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SyntheticDataBannerProps {
  message?: string
  className?: string
}

export function SyntheticDataBanner({
  message = 'Demonstration environment: detailed operational records are synthetic. Official scenario metrics (+40% referrals, 12 departments, 21-day typical wait) are provided by the challenge brief. No individual student identities or clinical diagnoses are used.',
  className,
}: SyntheticDataBannerProps) {
  return (
    <div
      role="note"
      className={cn(
        'flex items-start gap-2.5 rounded-xl border border-border bg-surface px-4 py-3 text-xs text-muted',
        className
      )}
    >
      <ShieldCheck
        className="mt-0.5 h-4 w-4 shrink-0 text-accent"
        aria-hidden="true"
      />
      <p className="leading-relaxed">{message}</p>
    </div>
  )
}
