import { AlertCircle, RotateCcw } from 'lucide-react';
import { getInitials } from '@/lib/navigation';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { IssueKeyChip } from './IssueKeyChip';
import { StatusBadge } from './StatusBadge';

export function AssignedEmployeesList({
  title,
  employees,
  loading = false,
  error = '',
  onRetry,
  emptyText = 'Belum ada pegawai yang terdaftar.',
  getSecondaryText,
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
        {title}
      </h5>

      {loading ? (
        <div className="flex flex-col gap-2" aria-busy="true" aria-label={`Memuat ${title}`}>
          <Skeleton className="h-12 rounded-[6px]" />
          <Skeleton className="h-12 rounded-[6px]" />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
          {onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRetry}
              className="h-7 rounded-[6px] px-2.5 text-xs"
            >
              <RotateCcw data-icon="inline-start" className="size-3.5" />
              Coba Lagi
            </Button>
          )}
        </div>
      ) : Array.isArray(employees) && employees.length > 0 ? (
        <div className="flex max-h-60 flex-col gap-2 overflow-y-auto pr-1">
          {employees.map((emp) => {
            const secondary = getSecondaryText ? getSecondaryText(emp) : '';
            return (
              <div
                key={emp.id}
                className="flex items-center justify-between gap-3 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar className="size-8 shrink-0 border border-border">
                    <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                      {getInitials(emp.full_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-sm font-medium text-foreground">
                      {emp.full_name}
                    </span>
                    <span className="inline-flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      {emp.employee_code && <IssueKeyChip code={emp.employee_code} size="sm" />}
                      {secondary && <span>{secondary}</span>}
                    </span>
                  </div>
                </div>
                <StatusBadge status={emp.status === 'active' ? 'active' : 'inactive'} />
              </div>
            );
          })}
        </div>
      ) : (
        <p className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3 text-xs text-muted-foreground">
          {emptyText}
        </p>
      )}
    </div>
  );
}
