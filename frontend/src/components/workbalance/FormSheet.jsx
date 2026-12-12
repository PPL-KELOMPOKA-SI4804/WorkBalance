import { cn } from '@/lib/utils';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';

const SIZE_CLASSES = {
  sm: 'sm:max-w-md data-[side=right]:sm:max-w-md',
  md: 'sm:max-w-lg data-[side=right]:sm:max-w-lg',
  lg: 'sm:max-w-2xl data-[side=right]:sm:max-w-2xl',
  xl: 'sm:max-w-4xl data-[side=right]:sm:max-w-4xl',
};

export function FormSheet({
  open,
  onOpenChange,
  title,
  description,
  headerBadge,
  metaPanel,
  metaTitle = 'Detail',
  size,
  loading = false,
  footer,
  children,
  className,
}) {
  const resolvedSize = size || (metaPanel ? 'xl' : 'md');

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        tabIndex={-1}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          event.currentTarget?.focus?.({ preventScroll: true });
        }}
        className={cn(
          'flex w-full flex-col gap-0 border-l border-border bg-[var(--ds-surface-overlay)] p-0 shadow-[var(--ds-shadow-overlay)] focus:outline-none',
          SIZE_CLASSES[resolvedSize] || SIZE_CLASSES.md,
          className
        )}
      >
        <SheetHeader className="border-b border-border px-5 pt-5 pb-4 sm:px-6">
          {headerBadge && (
            <div className="mb-1.5 flex flex-wrap items-center gap-2 pr-8">
              {headerBadge}
            </div>
          )}
          <SheetTitle className="pr-8 font-heading text-lg font-semibold tracking-[-0.02em] text-foreground text-balance">
            {title}
          </SheetTitle>
          {description && (
            <SheetDescription className="text-xs text-muted-foreground">
              {description}
            </SheetDescription>
          )}
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {loading ? (
            metaPanel ? (
              <div
                className="grid grid-cols-1 gap-6 lg:grid-cols-12"
                aria-busy="true"
                aria-label="Memuat detail"
              >
                <div className="flex flex-col gap-4 lg:col-span-7">
                  <Skeleton className="h-20 w-full rounded-[6px]" />
                  <Skeleton className="h-32 w-full rounded-[6px]" />
                </div>
                <div className="lg:col-span-5">
                  <Skeleton className="h-44 w-full rounded-[8px]" />
                </div>
              </div>
            ) : (
              <div
                className="flex flex-col gap-4"
                aria-busy="true"
                aria-label="Memuat detail"
              >
                <Skeleton className="h-20 w-full rounded-[6px]" />
                <div className="grid grid-cols-2 gap-3">
                  <Skeleton className="h-16 w-full rounded-[6px]" />
                  <Skeleton className="h-16 w-full rounded-[6px]" />
                </div>
                <Skeleton className="h-28 w-full rounded-[6px]" />
              </div>
            )
          ) : metaPanel ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-7">{children}</div>
              <aside className="min-w-0 lg:col-span-5">
                <div className="rounded-[8px] border border-border bg-[var(--ds-surface-sunken)] p-4 lg:sticky lg:top-0">
                  {metaTitle && (
                    <h3 className="mb-3 border-b border-border pb-2 text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                      {metaTitle}
                    </h3>
                  )}
                  {metaPanel}
                </div>
              </aside>
            </div>
          ) : (
            children
          )}
        </div>

        {footer && (
          <SheetFooter className="border-t border-border bg-[var(--ds-surface-sunken)] px-5 py-3.5 sm:flex-row sm:justify-end sm:gap-2 sm:px-6">
            {footer}
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
