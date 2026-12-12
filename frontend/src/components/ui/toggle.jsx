import * as React from "react"
import { cva } from "class-variance-authority";
import { cn } from "cn"
import { Toggle as TogglePrimitive } from "radix-ui"

const toggleVariants = cva(
  "group/toggle inline-flex items-center justify-center gap-1 rounded-[6px] text-sm font-medium whitespace-nowrap transition-colors outline-none hover:bg-hover-surface hover:text-foreground focus-visible:border-[var(--ds-border-focused)] focus-visible:ring-2 focus-visible:ring-[var(--ds-border-focused)]/35 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-[var(--ds-border-danger)] aria-invalid:ring-[var(--ds-border-danger)]/25 aria-pressed:bg-[var(--ds-background-selected)] aria-pressed:text-[var(--ds-text-selected)] data-[state=on]:bg-[var(--ds-background-selected)] data-[state=on]:text-[var(--ds-text-selected)] [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-transparent",
        outline:
          "border border-border bg-[var(--ds-surface)] text-muted-foreground hover:bg-hover-surface hover:text-foreground data-[state=on]:border-[var(--ds-border-selected)]/40",
      },
      size: {
        default:
          "h-8 min-w-8 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        sm: "h-8 min-w-8 rounded-[6px] px-2.5 text-xs has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 min-w-9 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Toggle({
  className,
  variant = "default",
  size = "default",
  ...props
}) {
  return (
    <TogglePrimitive.Root
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Toggle, toggleVariants }
