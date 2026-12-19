import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { IssueKeyChip, StatusBadge } from '@/components/workbalance';
import { formatDate, formatHours } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ASSIGNMENT_STATUS_META, getRealizationMeta } from './workLogMeta';

export default function WorkLogRealizationPanel({
  assignments,
  loading,
  isEmployee,
  readOnly,
  onLogForAssignment,
}) {
  return (
    <section className="overflow-hidden rounded-[8px] border border-border bg-[var(--ds-surface-raised)] shadow-[var(--ds-shadow-raised)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4 sm:px-6">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-base font-bold tracking-[-0.02em] text-foreground">
            {isEmployee ? 'Realisasi Tugas Saya' : 'Realisasi Tugas Tim'}
          </h2>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {assignments.length} tugas
          </span>
        </div>
      </div>

      {loading && assignments.length === 0 ? (
        <div className="divide-y divide-border">
          {[1, 2].map((item) => (
            <div key={item} className="flex flex-col gap-2.5 px-5 py-3.5">
              <Skeleton className="h-4 w-1/3 rounded-[6px]" />
              <Skeleton className="h-2 w-full rounded-full" />
            </div>
          ))}
        </div>
      ) : assignments.length === 0 ? (
        <div className="px-5 py-8 text-center text-xs text-muted-foreground">
          Belum ada penugasan tugas dalam cakupan filter saat ini.
        </div>
      ) : (
        <div
          className={cn(
            'divide-y divide-border transition-opacity duration-150',
            loading && assignments.length > 0 && 'pointer-events-none opacity-60'
          )}
        >
          {assignments.map((assign) => {
            const statusMeta =
              ASSIGNMENT_STATUS_META[assign.status] || ASSIGNMENT_STATUS_META.assigned;
            const realizationMeta = getRealizationMeta(
              assign.realization_rate,
              assign.actual_hours,
              assign.estimated_hours
            );

            return (
              <div
                key={assign.id}
                className="flex flex-col gap-2 px-5 py-3.5 transition-colors duration-150 hover:bg-hover-surface"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <IssueKeyChip prefix="ASG" id={assign.id} size="sm" />
                    <h3
                      className="truncate text-sm font-medium text-foreground"
                      title={assign.task?.title || 'Tugas'}
                    >
                      {assign.task?.title || 'Tugas'}
                    </h3>
                    <StatusBadge tone={statusMeta.tone} label={statusMeta.label} />
                  </div>

                  {!readOnly && assign.task?.status !== 'cancelled' && (
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => onLogForAssignment(assign)}
                      className="shrink-0"
                    >
                      <Plus data-icon="inline-start" className="size-3.5" />
                      Catat Log
                    </Button>
                  )}
                </div>

                <div
                  className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground tabular-nums"
                  title={realizationMeta.label}
                >
                  <span className="shrink-0">
                    Est {formatHours(assign.estimated_hours)} · Aktual{' '}
                    {formatHours(assign.actual_hours)} ·{' '}
                    <span
                      className={cn(
                        'font-medium',
                        assign.variance_hours > 0 ? 'text-warning' : 'text-success'
                      )}
                    >
                      {Number(assign.realization_rate || 0).toFixed(0)}%
                    </span>
                    {!isEmployee && assign.employee?.full_name
                      ? ` · ${assign.employee.full_name}`
                      : ''}
                    {assign.deadline ? ` · Tenggat ${formatDate(assign.deadline)}` : ''}
                  </span>
                  <Progress
                    value={realizationMeta.width}
                    className={cn('h-1.5 min-w-24 flex-1', realizationMeta.indicatorClass)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
