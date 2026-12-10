import * as React from "react"
import { cn } from "cn"

function Input({
  className,
  type,
  ...props
}) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-8 w-full min-w-0 rounded-[6px] border border-input bg-[var(--ds-background-input)] px-2.5 py-1 text-sm text-foreground transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-[var(--ds-text-subtlest)] hover:bg-[var(--ds-background-input-hovered)] focus-visible:border-[var(--ds-border-focused)] focus-visible:bg-[var(--ds-background-input)] focus-visible:ring-2 focus-visible:ring-[var(--ds-border-focused)]/30 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-[var(--ds-background-disabled)] disabled:opacity-60 aria-invalid:border-[var(--ds-border-danger)] aria-invalid:ring-2 aria-invalid:ring-[var(--ds-border-danger)]/25",
        className
      )}
      {...props}
    />
  )
}

export { Input }
