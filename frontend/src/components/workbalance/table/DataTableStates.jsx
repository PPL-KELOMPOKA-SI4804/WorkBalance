import { AlertCircle, Inbox } from 'lucide-react';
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

export function DataTableErrorState({ error, onRetry }) {
  return (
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
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          Coba Lagi
        </Button>
      )}
    </div>
  );
}

export function DataTableSkeleton({ pageSize }) {
  return (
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
  );
}

export function DataTableEmptyState({
  emptyTitle,
  emptyDescription,
  emptyAction,
}) {
  return (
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
  );
}
