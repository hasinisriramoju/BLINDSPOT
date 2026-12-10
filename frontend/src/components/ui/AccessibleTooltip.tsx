import { useId, useState, type ReactNode } from 'react'
import { HelpCircle } from 'lucide-react'

interface AccessibleTooltipProps {
  content: string
  label?: string
  children?: ReactNode
}

export function AccessibleTooltip({
  content,
  label = 'More information',
  children,
}: AccessibleTooltipProps) {
  const [open, setOpen] = useState(false)
  const tooltipId = useId()

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={label}
        aria-describedby={open ? tooltipId : undefined}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center justify-center rounded-full p-0.5 text-muted hover:text-foreground"
      >
        {children ?? <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />}
      </button>

      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className="absolute bottom-full left-1/2 z-30 mb-2 w-64 -translate-x-1/2 rounded-lg border border-border bg-primary p-2.5 text-left text-xs leading-relaxed text-white shadow-md"
        >
          {content}
        </span>
      )}
    </span>
  )
}
