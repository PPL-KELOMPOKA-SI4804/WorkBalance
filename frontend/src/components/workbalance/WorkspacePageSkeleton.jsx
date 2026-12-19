import { Skeleton } from '@/components/ui/skeleton';

/**
 * ADS-compliant page skeleton shown only during the initial lazy chunk load
 * of a workspace route (subsequent visits restore instantaneously via KeepAlive).
 */
export function WorkspacePageSkeleton() {
  return (
    <div
      className="space-y-4 py-1"
      role="status"
      aria-live="polite"
      aria-label="Memuat halaman..."
    >
      <div className="space-y-2">
        <Skeleton className="h-3.5 w-32 rounded-[4px]" />
        <Skeleton className="h-7 w-64 rounded-[6px]" />
        <Skeleton className="h-4 w-96 max-w-full rounded-[4px]" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-24 rounded-[8px]" />
        <Skeleton className="h-24 rounded-[8px]" />
        <Skeleton className="h-24 rounded-[8px]" />
        <Skeleton className="h-24 rounded-[8px]" />
      </div>

      <Skeleton className="h-72 w-full rounded-[8px]" />
    </div>
  );
}
