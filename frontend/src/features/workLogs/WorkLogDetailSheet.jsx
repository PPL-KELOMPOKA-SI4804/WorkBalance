import { AlertTriangle, Edit3 } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { FormSheet, IssueKeyChip, StatusBadge } from '@/components/workbalance';
import { formatDate, formatDateTime, formatHours } from '@/lib/format';
import { getInitials } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import { ASSIGNMENT_STATUS_META, getRealizationMeta } from './workLogMeta';

export default function WorkLogDetailSheet({
  open,
  onOpenChange,
  detailLog,
  loading,
  readOnly,
  onEdit,
}) {
  const dailyTotal = detailLog
    ? Number(detailLog.daily_total_hours ?? detailLog.hours_spent ?? 0)
    : 0;
  const dailyLimit = detailLog ? Number(detailLog.daily_limit_hours ?? 8) : 8;
  const exceedsDailyNormal = dailyTotal > dailyLimit;

  const taskAssignment = detailLog?.task_assignment;
  const assignmentStatusMeta = taskAssignment?.status
    ? ASSIGNMENT_STATUS_META[taskAssignment.status] || ASSIGNMENT_STATUS_META.assigned
    : null;
  const realizationMeta =
    taskAssignment?.task && taskAssignment.realization_rate !== undefined
      ? getRealizationMeta(
          taskAssignment.realization_rate,
          taskAssignment.actual_hours,
          taskAssignment.task.estimated_hours
        )
      : null;

  return (
    <FormSheet
      open={open && Boolean(detailLog)}
      onOpenChange={onOpenChange}
      title="Detail Log Jam Kerja"
      description={
        detailLog
          ? `${detailLog.employee?.full_name || '-'} · ${formatDate(detailLog.work_date)}`
          : undefined
      }
      headerBadge={
        detailLog ? (
          <>
            <IssueKeyChip prefix="LOG" id={detailLog.id} />
            <StatusBadge
              tone={exceedsDailyNormal ? 'warning' : 'success'}
              label={
                exceedsDailyNormal ? 'Melebihi batas normal harian' : 'Dalam batas normal'
              }
            />
          </>
        ) : undefined
      }
      metaTitle="Detail Catatan"
      metaPanel={
        detailLog ? (
          <dl className="flex flex-col gap-3.5 text-xs">
            <div className="flex flex-col gap-1.5">
              <dt className="text-[var(--ds-text-subtlest)]">Pegawai</dt>
              <dd className="flex items-center gap-2.5">
                <Avatar className="size-7 shrink-0 border border-border">
                  <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                    {getInitials(detailLog.employee?.full_name)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate font-medium text-foreground">
                    {detailLog.employee?.full_name || '-'}
                  </span>
                  {detailLog.employee?.employee_code && (
                    <IssueKeyChip
                      code={detailLog.employee.employee_code}
                      size="sm"
                      className="w-fit"
                    />
                  )}
                </div>
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
              <dt className="text-[var(--ds-text-subtlest)]">Departemen</dt>
              <dd className="flex min-w-0 items-center gap-1.5 text-right font-medium text-foreground">
                {detailLog.employee?.department?.code && (
                  <IssueKeyChip code={detailLog.employee.department.code} size="sm" />
                )}
                <span className="truncate">{detailLog.employee?.department?.name || '-'}</span>
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
              <dt className="text-[var(--ds-text-subtlest)]">Tanggal Kerja</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {formatDate(detailLog.work_date)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
              <dt className="text-[var(--ds-text-subtlest)]">Durasi Aktual</dt>
              <dd className="font-semibold text-[var(--ds-link)] tabular-nums">
                {formatHours(detailLog.hours_spent)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
              <dt className="text-[var(--ds-text-subtlest)]">Dicatat Pada</dt>
              <dd className="text-muted-foreground tabular-nums">
                {formatDateTime(detailLog.created_at)}
              </dd>
            </div>
          </dl>
        ) : undefined
      }
      size="xl"
      loading={loading}
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
          {!readOnly && detailLog && (
            <Button
              type="button"
              variant="default"
              onClick={() => {
                onOpenChange(false);
                onEdit(detailLog);
              }}
            >
              <Edit3 data-icon="inline-start" className="size-4" />
              Edit Catatan
            </Button>
          )}
        </>
      }
    >
      {detailLog && (
        <div className="flex flex-col gap-5">
          {exceedsDailyNormal && (
            <div className="flex items-start gap-2.5 rounded-[6px] border border-warning-border bg-warning-subtle px-3.5 py-2.5 text-xs text-warning">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <p>
                Total catatan harian mencapai{' '}
                <span className="font-semibold tabular-nums">{formatHours(dailyTotal)}</span>{' '}
                (melebihi batas normal harian{' '}
                <span className="font-semibold tabular-nums">{formatHours(dailyLimit)}</span>).
              </p>
            </div>
          )}

          <div className="flex flex-col gap-2 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-4">
            <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
              Deskripsi Aktivitas
            </span>
            <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">
              {detailLog.activity_description}
            </p>
          </div>

          <div className="flex flex-col gap-2.5 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-4">
            <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
              Penugasan Tugas & Realisasi
            </span>
            {taskAssignment?.task ? (
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <IssueKeyChip prefix="ASG" id={taskAssignment.id} size="sm" />
                  <span className="text-sm font-semibold text-foreground">
                    {taskAssignment.task.title}
                  </span>
                  {assignmentStatusMeta && (
                    <StatusBadge
                      tone={assignmentStatusMeta.tone}
                      label={assignmentStatusMeta.label}
                    />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
                  <span>Estimasi {formatHours(taskAssignment.task.estimated_hours)}</span>
                  {taskAssignment.actual_hours !== undefined && (
                    <span>· Aktual {formatHours(taskAssignment.actual_hours)}</span>
                  )}
                  {taskAssignment.deadline && (
                    <span>· Tenggat {formatDate(taskAssignment.deadline)}</span>
                  )}
                </div>
                {realizationMeta && (
                  <div className="flex items-center gap-2.5">
                    <Progress
                      value={realizationMeta.width}
                      className={cn('h-1.5 flex-1', realizationMeta.indicatorClass)}
                    />
                    <span className="text-xs font-medium text-foreground tabular-nums">
                      {Number(taskAssignment.realization_rate || 0).toFixed(0)}%
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <span className="text-sm font-medium text-muted-foreground">
                Aktivitas Umum / Non-Penugasan
              </span>
            )}
          </div>
        </div>
      )}
    </FormSheet>
  );
}
