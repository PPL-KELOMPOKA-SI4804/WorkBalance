import * as React from "react"
import { cva } from "class-variance-authority";
import { cn } from "cn"
import { Slot } from "radix-ui"

const badgeVariants = cva(
  "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-[4px] border border-transparent px-1.5 py-0.5 text-[11px] font-semibold tracking-[0.01em] whitespace-nowrap transition-colors focus-visible:border-[var(--ds-border-focused)] focus-visible:ring-2 focus-visible:ring-[var(--ds-border-focused)]/35 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-[var(--ds-border-danger)] aria-invalid:ring-[var(--ds-border-danger)]/25 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary/85",
        secondary:
          "bg-secondary text-secondary-foreground [a]:hover:bg-hover-surface-strong",
        destructive:
          "border-danger-border bg-danger-subtle text-danger focus-visible:ring-[var(--ds-border-danger)]/25 [a]:hover:bg-danger-subtle/80",
        outline:
          "border-border bg-transparent text-foreground [a]:hover:bg-hover-surface",
        ghost:
          "hover:bg-hover-surface-strong hover:text-foreground",
        link: "text-[var(--ds-link)] underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
