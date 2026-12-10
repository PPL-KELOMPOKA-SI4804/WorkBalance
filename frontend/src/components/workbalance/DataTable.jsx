import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFns,
  flexRender,
  sortFns,
  stockFeatures,
  useTable,
} from '@tanstack/react-table';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Inbox,
  Search,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { detectCellOverflowText } from './TruncatedText';

const INITIAL_COLUMN_RESIZING = {
  startOffset: null,
  startSize: null,
  deltaOffset: null,
  deltaPercentage: null,
  isResizingColumn: false,
  columnSizingStart: [],
};

const CELL_TOOLTIP_DELAY_MS = 150;

function OverflowTooltipCell({
  as: CellComponent = TableCell,
  disabled = false,
  children,
  ...props
}) {
  const cellRef = useRef(null);
  const timerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [overflowText, setOverflowText] = useState('');

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimer(), [clearTimer]);

  useEffect(() => {
    if (disabled) {
      clearTimer();
      setOpen(false);
    }
  }, [disabled, clearTimer]);

  const handleMouseEnter = useCallback(() => {
    clearTimer();
    if (disabled) return;
    const text = detectCellOverflowText(cellRef.current);
    if (!text) {
      setOpen(false);
      setOverflowText('');
      return;
    }
    setOverflowText(text);
    timerRef.current = window.setTimeout(() => {
      setOpen(true);
    }, CELL_TOOLTIP_DELAY_MS);
  }, [clearTimer, disabled]);

  const handleClose = useCallback(() => {
    clearTimer();
    setOpen(false);
  }, [clearTimer]);

  return (
    <Tooltip open={open}>
      <TooltipTrigger asChild>
        <CellComponent
          ref={cellRef}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleClose}
          onMouseDown={handleClose}
          {...props}
        >
          {children}
        </CellComponent>
      </TooltipTrigger>
      {open && overflowText && (
        <TooltipContent
          side="top"
          align="start"
          sideOffset={6}
          className="max-w-sm whitespace-normal break-words px-3 py-2 text-xs leading-relaxed"
        >
          {overflowText}
        </TooltipContent>
      )}
    </Tooltip>
  );
}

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

export function DataTable({
  columns,
  data = [],
  title,
  description,
  countLabel,
  loading = false,
  error = '',
  onRetry,
  searchable = true,
  searchPlaceholder = 'Cari...',
  searchValue,
  onSearchChange,
  filterSlot,
  actionsSlot,
  pageSize = 10,
  resizable = true,
  emptyTitle = 'Belum ada data',
  emptyDescription = 'Data akan muncul di sini setelah tersedia atau sesuai filter yang dipilih.',
  emptyAction,
  onRowClick,
  className,
}) {
  const searchInputId = useId();
  const prefersReducedMotion = useReducedMotion();
  const [sorting, setSorting] = useState([]);
  const [internalSearch, setInternalSearch] = useState('');
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize });
  const [columnSizing, setColumnSizing] = useState({});
  const [columnResizing, setColumnResizing] = useState(INITIAL_COLUMN_RESIZING);

  const isControlledSearch = typeof onSearchChange === 'function';
  const activeSearch = isControlledSearch ? searchValue ?? '' : internalSearch;

  const handleSearch = (val) => {
    if (isControlledSearch) {
      onSearchChange(val);
    } else {
      setInternalSearch(val);
    }
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  };

  const [features] = useState(() => ({
    ...stockFeatures,
    filterFns,
    sortFns,
    filteredRowModel: createFilteredRowModel(),
    sortedRowModel: createSortedRowModel(),
    paginatedRowModel: createPaginatedRowModel(),
  }));

  const safeData = useMemo(() => (Array.isArray(data) ? data : []), [data]);

  const table = useTable(
    {
      features,
      data: safeData,
      columns,
      enableColumnResizing: resizable,
      columnResizeMode: 'onChange',
      defaultColumn: {
        size: 160,
        minSize: 72,
        maxSize: 560,
      },
      state: {
        sorting,
        globalFilter: isControlledSearch ? '' : activeSearch,
        pagination,
        columnSizing,
        columnResizing,
      },
      onSortingChange: setSorting,
      onPaginationChange: setPagination,
      onColumnSizingChange: setColumnSizing,
      onColumnResizingChange: setColumnResizing,
      onGlobalFilterChange: (val) => {
        if (!isControlledSearch) setInternalSearch(String(val ?? ''));
      },
    },
    (state) => state
  );

  const rows = table.getRowModel().rows;
  const totalFiltered = table.getFilteredRowModel().rows.length;
  const pageCount = Math.max(1, table.getPageCount());
  const { pageIndex, pageSize: currentPageSize } = table.state.pagination;
  const rangeStart = totalFiltered === 0 ? 0 : pageIndex * currentPageSize + 1;
  const rangeEnd = Math.min(totalFiltered, (pageIndex + 1) * currentPageSize);

  const isInitialLoading = loading && safeData.length === 0;
  const isRefetching = loading && safeData.length > 0;
  const isAnyResizing = Boolean(columnResizing?.isResizingColumn);
  const hasCustomWidths = Object.keys(columnSizing).length > 0;
  const totalColumnWidth = resizable ? table.getCenterTotalSize() : null;

  const pageNumbers = useMemo(
    () => buildPaginationRange(pageIndex, pageCount),
    [pageIndex, pageCount]
  );

  const hasToolbarRow = searchable || Boolean(filterSlot) || (resizable && hasCustomWidths);

  return (
    <div
      data-slot="data-table"
      className={cn(
        'relative flex flex-col overflow-hidden rounded-[8px] border border-border bg-[var(--ds-surface-raised)] shadow-[var(--ds-shadow-raised)]',
        className
      )}
    >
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
            'flex flex-col gap-2.5 px-4 pb-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between',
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
                onChange={(e) => handleSearch(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-8 rounded-[6px] pl-8 pr-7 text-xs sm:text-[13px]"
              />
              {activeSearch && (
                <button
                  type="button"
                  onClick={() => handleSearch('')}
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
                  onClick={() => table.resetColumnSizing()}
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

      {/* Content states: Error | Initial Skeleton | Empty | Table */}
      {error ? (
        <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <div className="flex size-10 items-center justify-center rounded-full bg-danger-subtle text-danger">
            <AlertCircle className="size-5" />
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-sm font-semibold text-foreground">
              Gagal memuat data
            </p>
            <p className="max-w-md text-xs text-muted-foreground">{error}</p>
          </div>
          {onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry}>
              Coba Lagi
            </Button>
          )}
        </div>
      ) : isInitialLoading ? (
        <div className="flex flex-col gap-2 px-4 pb-5 sm:px-5">
          <Skeleton className="h-9 w-full rounded-[6px]" />
          {Array.from({ length: Math.min(pageSize, 6) }).map((_, idx) => (
            <div key={idx} className="flex items-center gap-3 py-1">
              <Skeleton className="h-7 w-1/4 rounded-[6px]" />
              <Skeleton className="h-7 w-1/3 rounded-[6px]" />
              <Skeleton className="h-7 w-1/5 rounded-[6px]" />
              <Skeleton className="h-7 flex-1 rounded-[6px]" />
            </div>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Empty className="border-0 py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Inbox className="size-5" />
            </EmptyMedia>
            <EmptyTitle>{emptyTitle}</EmptyTitle>
            <EmptyDescription>{emptyDescription}</EmptyDescription>
          </EmptyHeader>
          {emptyAction && <EmptyContent>{emptyAction}</EmptyContent>}
        </Empty>
      ) : (
        <div
          className={cn(
            'overflow-x-auto px-4 pb-2 transition-opacity duration-150 sm:px-5',
            isRefetching && 'pointer-events-none opacity-60',
            isAnyResizing && 'select-none'
          )}
        >
          <Table
            className={cn(resizable && 'table-fixed')}
            style={
              resizable && totalColumnWidth
                ? { width: `${totalColumnWidth}px`, minWidth: '100%' }
                : undefined
            }
          >
            <TableHeader className="[&_tr]:border-b-2 [&_tr]:border-border">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow
                  key={headerGroup.id}
                  className="bg-transparent hover:bg-transparent"
                >
                  {headerGroup.headers.map((header, idx) => {
                    const canSort = header.column.getCanSort();
                    const sortDir = header.column.getIsSorted();
                    const colMetaClass = header.column.columnDef.meta?.className;
                    const isLast = idx === headerGroup.headers.length - 1;
                    const canResize =
                      resizable && !isLast && header.column.getCanResize();
                    const isResizing = header.column.getIsResizing();
                    const headerTitle =
                      typeof header.column.columnDef.header === 'string'
                        ? header.column.columnDef.header
                        : header.column.id;

                    return (
                      <OverflowTooltipCell
                        key={header.id}
                        as={TableHead}
                        disabled={isAnyResizing || header.column.id === 'actions'}
                        style={
                          resizable
                            ? {
                                width: `${header.getSize()}px`,
                                minWidth: `${header.column.columnDef.minSize ?? 72}px`,
                              }
                            : undefined
                        }
                        className={cn(
                          'relative h-[34px] px-3 text-xs font-semibold text-muted-foreground',
                          colMetaClass
                        )}
                      >
                        <div className="flex min-w-0 items-center overflow-hidden pr-1">
                          {header.isPlaceholder ? null : canSort ? (
                            <button
                              type="button"
                              onClick={header.column.getToggleSortingHandler()}
                              className="group/sort inline-flex min-w-0 items-center gap-1.5 rounded-[4px] px-1 -mx-1 py-0.5 text-left font-semibold text-muted-foreground transition-colors duration-150 hover:bg-hover-surface-strong hover:text-foreground"
                            >
                              <span className="truncate">
                                {flexRender(
                                  header.column.columnDef.header,
                                  header.getContext()
                                )}
                              </span>
                              {sortDir === 'asc' ? (
                                <ArrowUp className="size-3.5 shrink-0 text-[var(--ds-icon-selected)]" />
                              ) : sortDir === 'desc' ? (
                                <ArrowDown className="size-3.5 shrink-0 text-[var(--ds-icon-selected)]" />
                              ) : (
                                <ArrowUpDown className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover/sort:text-[var(--ds-icon-selected)]" />
                              )}
                            </button>
                          ) : (
                            <span className="truncate">
                              {flexRender(
                                header.column.columnDef.header,
                                header.getContext()
                              )}
                            </span>
                          )}
                        </div>

                        {canResize && (
                          <div
                            role="separator"
                            aria-orientation="vertical"
                            aria-label={`Ubah lebar kolom ${headerTitle}`}
                            title="Tahan & geser untuk ubah lebar kolom · Klik 2x untuk reset"
                            onMouseDown={header.getResizeHandler()}
                            onTouchStart={header.getResizeHandler()}
                            onClick={(event) => event.stopPropagation()}
                            onDoubleClick={(event) => {
                              event.stopPropagation();
                              header.column.resetSize();
                            }}
                            className="group/resizer absolute top-1.5 -right-1.5 bottom-1.5 z-20 flex w-3 cursor-col-resize items-center justify-center touch-none select-none"
                          >
                            <span
                              className={cn(
                                'h-full rounded-full transition-all duration-150',
                                isResizing
                                  ? 'w-[2px] bg-[var(--ds-border-selected)]'
                                  : 'w-px bg-border group-hover/resizer:w-[2px] group-hover/resizer:bg-[var(--ds-border-selected)]'
                              )}
                            />
                          </div>
                        )}
                      </OverflowTooltipCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow
                  key={row.id}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={
                    onRowClick ? () => onRowClick(row.original) : undefined
                  }
                  onKeyDown={
                    onRowClick
                      ? (event) => {
                          if (event.target !== event.currentTarget) return;
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onRowClick(row.original);
                          }
                        }
                      : undefined
                  }
                  className={cn(
                    'group/row border-b border-border transition-colors duration-100 last:border-b-0 hover:bg-hover-surface',
                    onRowClick &&
                      'cursor-pointer hover:shadow-[inset_3px_0_0_var(--ds-border-selected)] focus-visible:bg-hover-surface focus-visible:shadow-[inset_3px_0_0_var(--ds-border-selected)] focus-visible:outline-none'
                  )}
                >
                  {row.getVisibleCells().map((cell) => (
                    <OverflowTooltipCell
                      key={cell.id}
                      as={TableCell}
                      disabled={isAnyResizing || cell.column.id === 'actions'}
                      style={
                        resizable
                          ? {
                              width: `${cell.column.getSize()}px`,
                              minWidth: `${cell.column.columnDef.minSize ?? 72}px`,
                            }
                          : undefined
                      }
                      className={cn(
                        'px-3 py-2.5 text-[13.5px] leading-5',
                        resizable ? 'overflow-hidden' : 'whitespace-normal',
                        cell.column.columnDef.meta?.className
                      )}
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </OverflowTooltipCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* ADS Compact Numbered Pagination Footer (< 1 2 3 ... N >) */}
      {!isInitialLoading && !error && totalFiltered > currentPageSize && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-2.5 text-xs text-muted-foreground sm:px-5">
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Halaman sebelumnya"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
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
                  onClick={() => table.setPageIndex(item)}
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
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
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
      )}
    </div>
  );
}
