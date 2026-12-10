import * as React from "react"
import { cn } from "cn"

function Textarea({
  className,
  ...props
}) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full rounded-[6px] border border-input bg-[var(--ds-background-input)] px-2.5 py-2 text-sm text-foreground transition-colors outline-none placeholder:text-[var(--ds-text-subtlest)] hover:bg-[var(--ds-background-input-hovered)] focus-visible:border-[var(--ds-border-focused)] focus-visible:bg-[var(--ds-background-input)] focus-visible:ring-2 focus-visible:ring-[var(--ds-border-focused)]/30 disabled:cursor-not-allowed disabled:bg-[var(--ds-background-disabled)] disabled:opacity-60 aria-invalid:border-[var(--ds-border-danger)] aria-invalid:ring-2 aria-invalid:ring-[var(--ds-border-danger)]/25",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
