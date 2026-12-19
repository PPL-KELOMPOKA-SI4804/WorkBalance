import { flexRender } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { OverflowTooltipCell } from './OverflowTooltipCell';

export function DataTableContent({
  table,
  rows,
  resizable,
  totalColumnWidth,
  isRefetching,
  isAnyResizing,
  onRowClick,
}) {
  return (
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
  );
}
