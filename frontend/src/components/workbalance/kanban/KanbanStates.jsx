import { AlertCircle, Inbox } from 'lucide-react';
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
import { Skeleton } from '@/components/ui/skeleton';

export function KanbanErrorState({ error, onRetry, className }) {
  return (
    <div
      data-slot="kanban-board"
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] px-6 py-12 text-center shadow-[var(--ds-shadow-raised)]',
        className
      )}
    >
      <div className="flex size-10 items-center justify-center rounded-full bg-danger-subtle text-danger">
        <AlertCircle className="size-5" />
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-foreground">
          Gagal memuat papan
        </p>
        <p className="max-w-md text-xs text-muted-foreground">{error}</p>
      </div>
      {onRetry && (
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          Coba Lagi
        </Button>
      )}
    </div>
  );
}

export function KanbanLoadingSkeleton({ columns, gridColsClass, className }) {
  const placeholderCols =
    columns.length > 0 ? columns : [{ id: '1' }, { id: '2' }, { id: '3' }];

  return (
    <div
      data-slot="kanban-board"
      className={cn('grid grid-cols-1 gap-3 md:grid-cols-2', gridColsClass, className)}
    >
      {placeholderCols.map((col) => (
        <div
          key={col.id}
          className="flex flex-col gap-2.5 rounded-[8px] border border-border bg-[var(--ds-surface-sunken)] p-2.5"
        >
          <Skeleton className="h-6 w-28 rounded-[4px]" />
          <Skeleton className="h-24 w-full rounded-[6px]" />
          <Skeleton className="h-24 w-full rounded-[6px]" />
          <Skeleton className="h-24 w-full rounded-[6px]" />
        </div>
      ))}
    </div>
  );
}

export function KanbanEmptyState({
  emptyTitle,
  emptyDescription,
  emptyAction,
  className,
}) {
  return (
    <div
      data-slot="kanban-board"
      className={cn(
        'rounded-[8px] border border-border bg-[var(--ds-surface-raised)] shadow-[var(--ds-shadow-raised)]',
        className
      )}
    >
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
    </div>
  );
}
