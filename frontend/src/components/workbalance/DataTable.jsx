import { useId, useMemo, useState } from 'react';
import {
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFns,
  sortFns,
  stockFeatures,
  useTable,
} from '@tanstack/react-table';
import { cn } from '@/lib/utils';
import { DataTableContent } from './table/DataTableContent';
import { DataTablePagination } from './table/DataTablePagination';
import {
  DataTableEmptyState,
  DataTableErrorState,
  DataTableSkeleton,
} from './table/DataTableStates';
import { DataTableToolbar } from './table/DataTableToolbar';

const INITIAL_COLUMN_RESIZING = {
  startOffset: null,
  startSize: null,
  deltaOffset: null,
  deltaPercentage: null,
  isResizingColumn: false,
  columnSizingStart: [],
};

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

  return (
    <div
      data-slot="data-table"
      className={cn(
        'relative flex flex-col overflow-hidden rounded-[8px] border border-border bg-[var(--ds-surface-raised)] shadow-[var(--ds-shadow-raised)]',
        className
      )}
    >
      <DataTableToolbar
        title={title}
        description={description}
        countLabel={countLabel}
        totalFiltered={totalFiltered}
        actionsSlot={actionsSlot}
        searchable={searchable}
        searchInputId={searchInputId}
        searchPlaceholder={searchPlaceholder}
        activeSearch={activeSearch}
        onSearch={handleSearch}
        filterSlot={filterSlot}
        resizable={resizable}
        hasCustomWidths={hasCustomWidths}
        onResetWidths={() => table.resetColumnSizing()}
        isRefetching={isRefetching}
      />

      {/* Content states: Error | Initial Skeleton | Empty | Table */}
      {error ? (
        <DataTableErrorState error={error} onRetry={onRetry} />
      ) : isInitialLoading ? (
        <DataTableSkeleton pageSize={pageSize} />
      ) : rows.length === 0 ? (
        <DataTableEmptyState
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
          emptyAction={emptyAction}
        />
      ) : (
        <DataTableContent
          table={table}
          rows={rows}
          resizable={resizable}
          totalColumnWidth={totalColumnWidth}
          isRefetching={isRefetching}
          isAnyResizing={isAnyResizing}
          onRowClick={onRowClick}
        />
      )}

      {/* ADS Compact Numbered Pagination Footer (< 1 2 3 ... N >) */}
      {!isInitialLoading && !error && totalFiltered > currentPageSize && (
        <DataTablePagination
          pageIndex={pageIndex}
          pageCount={pageCount}
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
          totalFiltered={totalFiltered}
          canPreviousPage={table.getCanPreviousPage()}
          canNextPage={table.getCanNextPage()}
          onPreviousPage={() => table.previousPage()}
          onNextPage={() => table.nextPage()}
          onSetPageIndex={(index) => table.setPageIndex(index)}
        />
      )}
    </div>
  );
}
