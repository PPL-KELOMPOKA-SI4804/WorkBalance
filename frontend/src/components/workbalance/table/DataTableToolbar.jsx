import { motion, useReducedMotion } from 'motion/react';
import { Columns3, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function DataTableToolbar({
  title,
  description,
  countLabel,
  totalFiltered,
  actionsSlot,
  searchable,
  searchInputId,
  searchPlaceholder,
  activeSearch,
  onSearch,
  filterSlot,
  resizable,
  hasCustomWidths,
  onResetWidths,
  isRefetching,
}) {
  const prefersReducedMotion = useReducedMotion();
  const hasToolbarRow = searchable || Boolean(filterSlot) || (resizable && hasCustomWidths);

  return (
    <>
      {/* Dynamic Table Card Header: Title + Count on left, Primary CTA on top-right */}
      {(title || actionsSlot) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-3 sm:px-5">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2">
              {title && (
                <h3 className="font-heading text-[15px] font-semibold tracking-[-0.015em] text-foreground">
                  {title}
                </h3>
              )}
              <span className="inline-flex h-5 items-center rounded-[4px] bg-secondary px-1.5 font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
                {totalFiltered}
                {countLabel ? ` ${countLabel}` : ''}
              </span>
            </div>
            {description && (
              <p className="text-xs text-muted-foreground">{description}</p>
            )}
          </div>

          {actionsSlot && (
            <div className="flex flex-wrap items-center gap-2">{actionsSlot}</div>
          )}
        </div>
      )}

      {/* Single-Row Search & Inline Filter Bar */}
      {hasToolbarRow && (
        <div
          className={cn(
            'flex flex-col gap-2.5 px-4 pb-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between print:hidden',
            !title && !actionsSlot && 'pt-4'
          )}
        >
          {searchable && (
            <div className="relative w-full lg:max-w-sm lg:flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[var(--ds-icon-subtlest)]"
              />
              <Input
                id={searchInputId}
                name="table_search"
                type="text"
                value={activeSearch}
                onChange={(e) => onSearch(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-8 rounded-[6px] pl-8 pr-7 text-xs sm:text-[13px]"
              />
              {activeSearch && (
                <button
                  type="button"
                  onClick={() => onSearch('')}
                  aria-label="Hapus pencarian"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-[4px] p-0.5 text-muted-foreground transition-colors hover:bg-hover-surface-strong hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          )}

          {(filterSlot || (resizable && hasCustomWidths)) && (
            <div className="flex flex-wrap items-center gap-2">
              {filterSlot}
              {resizable && hasCustomWidths && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onResetWidths}
                  className="h-8 rounded-[6px] text-xs text-muted-foreground hover:text-foreground"
                >
                  <Columns3 data-icon="inline-start" />
                  Reset Lebar
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Non-destructive refetch loading progress indicator */}
      {isRefetching && (
        <div
          aria-live="polite"
          aria-label="Memperbarui data tabel"
          className="relative h-0.5 w-full overflow-hidden bg-muted"
        >
          <motion.div
            className="absolute inset-y-0 w-1/3 rounded-full bg-primary"
            initial={{ x: '-100%' }}
            animate={
              prefersReducedMotion ? { x: '0%', width: '100%' } : { x: '320%' }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0.15 }
                : { duration: 1.1, repeat: Infinity, ease: 'easeInOut' }
            }
          />
        </div>
      )}
    </>
  );
}
