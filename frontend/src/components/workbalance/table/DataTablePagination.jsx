import { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

function buildPaginationRange(currentPage, totalPages) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i);
  }
  const pages = new Set([0, totalPages - 1, currentPage]);
  if (currentPage > 0) pages.add(currentPage - 1);
  if (currentPage < totalPages - 1) pages.add(currentPage + 1);
  if (currentPage <= 1) pages.add(2);
  if (currentPage >= totalPages - 2) pages.add(totalPages - 3);

  const sorted = Array.from(pages)
    .filter((p) => p >= 0 && p < totalPages)
    .sort((a, b) => a - b);

  const items = [];
  for (let i = 0; i < sorted.length; i += 1) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      items.push(`ellipsis-${i}`);
    }
    items.push(sorted[i]);
  }
  return items;
}

export function DataTablePagination({
  pageIndex,
  pageCount,
  rangeStart,
  rangeEnd,
  totalFiltered,
  canPreviousPage,
  canNextPage,
  onPreviousPage,
  onNextPage,
  onSetPageIndex,
}) {
  const pageNumbers = useMemo(
    () => buildPaginationRange(pageIndex, pageCount),
    [pageIndex, pageCount]
  );

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-2.5 text-xs text-muted-foreground sm:px-5 print:hidden">
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label="Halaman sebelumnya"
          onClick={onPreviousPage}
          disabled={!canPreviousPage}
          className="size-7 rounded-[6px]"
        >
          <ChevronLeft className="size-3.5" />
        </Button>

        {pageNumbers.map((item) => {
          if (typeof item === 'string') {
            return (
              <span
                key={item}
                className="flex size-7 items-center justify-center text-xs text-muted-foreground"
              >
                ...
              </span>
            );
          }
          const isCurrent = item === pageIndex;
          return (
            <button
              key={item}
              type="button"
              onClick={() => onSetPageIndex(item)}
              aria-current={isCurrent ? 'page' : undefined}
              className={cn(
                'flex size-7 items-center justify-center rounded-[6px] text-xs tabular-nums transition-colors duration-100',
                isCurrent
                  ? 'border border-[var(--ds-border-selected)]/40 bg-[var(--ds-background-selected)] font-semibold text-[var(--ds-text-selected)]'
                  : 'text-muted-foreground hover:bg-hover-surface-strong hover:text-foreground'
              )}
            >
              {item + 1}
            </button>
          );
        })}

        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label="Halaman berikutnya"
          onClick={onNextPage}
          disabled={!canNextPage}
          className="size-7 rounded-[6px]"
        >
          <ChevronRight className="size-3.5" />
        </Button>
      </div>

      <span className="tabular-nums">
        Menampilkan{' '}
        <span className="font-semibold text-foreground">
          {rangeStart}-{rangeEnd}
        </span>{' '}
        dari{' '}
        <span className="font-semibold text-foreground">{totalFiltered}</span>
      </span>
    </div>
  );
}
