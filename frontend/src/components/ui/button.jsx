import * as React from "react"
import { cva } from "class-variance-authority";
import { cn } from "cn"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-[6px] border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-colors duration-150 outline-none select-none focus-visible:border-[var(--ds-border-focused)] focus-visible:ring-2 focus-visible:ring-[var(--ds-border-focused)]/35 active:not-aria-[haspopup]:translate-y-0 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-[var(--ds-border-danger)] aria-invalid:ring-2 aria-invalid:ring-[var(--ds-border-danger)]/25 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--ds-background-brand-bold)] text-[var(--ds-text-inverse)] hover:bg-primary/90 active:brightness-95",
        cta:
          "bg-foreground text-background font-semibold hover:bg-foreground/90 active:brightness-95",
        outline:
          "border-border bg-[var(--ds-surface)] text-foreground hover:border-hover-border hover:bg-hover-surface active:bg-[var(--ds-surface-pressed)] aria-expanded:border-hover-border aria-expanded:bg-hover-surface",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-hover-surface-strong hover:text-foreground active:bg-[var(--ds-background-neutral-pressed)] aria-expanded:bg-hover-surface aria-expanded:text-foreground",
        ghost:
          "text-foreground hover:bg-hover-surface-strong active:bg-[var(--ds-background-neutral-pressed)] aria-expanded:bg-hover-surface aria-expanded:text-foreground",
        destructive:
          "bg-[var(--ds-background-danger-bold)] text-[var(--ds-text-inverse)] hover:bg-[var(--ds-background-danger-bold-hovered)] focus-visible:border-[var(--ds-border-danger)] focus-visible:ring-[var(--ds-border-danger)]/35 active:brightness-95",
        link: "text-[var(--ds-link)] underline-offset-4 hover:underline active:text-[var(--ds-link-pressed)]",
      },
      size: {
        default:
          "h-8 gap-1.5 px-3 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2.5",
        xs: "h-6 gap-1 rounded-[4px] px-2 text-xs in-data-[slot=button-group]:rounded-[6px] has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 rounded-[6px] px-2.5 text-[0.8125rem] in-data-[slot=button-group]:rounded-[6px] has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-1.5 px-3.5 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5",
        icon: "size-8",
        "icon-xs":
          "size-6 rounded-[4px] in-data-[slot=button-group]:rounded-[6px] [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-7 rounded-[6px] in-data-[slot=button-group]:rounded-[6px]",
        "icon-lg": "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
