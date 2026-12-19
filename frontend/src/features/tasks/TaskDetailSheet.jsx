import { Calendar, ClipboardList, Edit3 } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { FormSheet, IssueKeyChip, StatusBadge } from '@/components/workbalance';
import { formatDate } from '@/lib/format';
import { getInitials } from '@/lib/navigation';
import {
  ASSIGNMENT_STATUS_META,
  PRIORITY_META,
  TASK_STATUS_META,
  getTaskDeadlineBadge,
} from './taskMeta';

export default function TaskDetailSheet({
  open,
  onOpenChange,
  task,
  loading,
  readOnly,
  onEdit,
}) {
  const priorityMeta = task
    ? PRIORITY_META[task.priority] || PRIORITY_META.medium
    : PRIORITY_META.medium;
  const statusMeta = task
    ? TASK_STATUS_META[task.status] || TASK_STATUS_META.open
    : TASK_STATUS_META.open;
  const deadlineHint = task ? getTaskDeadlineBadge(task.due_date, task.status) : null;

  return (
    <FormSheet
      open={open && Boolean(task)}
      onOpenChange={onOpenChange}
      title={task?.title || 'Detail Tugas'}
      description={
        task ? `${task.department?.name || '-'} · Tenggat ${formatDate(task.due_date)}` : undefined
      }
      headerBadge={
        task && (
          <>
            <IssueKeyChip prefix="TSK" id={task.id} icon={ClipboardList} tone="info" />
            <StatusBadge tone={priorityMeta.tone} label={`Prioritas ${priorityMeta.label}`} />
            <StatusBadge tone={statusMeta.tone} label={statusMeta.label} />
            {deadlineHint && <StatusBadge tone={deadlineHint.tone} label={deadlineHint.text} />}
          </>
        )
      }
      metaTitle="Detail Tugas"
      metaPanel={
        task && (
          <dl className="flex flex-col gap-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Departemen</dt>
              <dd className="flex items-center gap-1.5 text-right font-medium text-foreground">
                {task.department?.code && (
                  <IssueKeyChip code={task.department.code} size="sm" />
                )}
                <span>{task.department?.name || '-'}</span>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Pembuat Tugas</dt>
              <dd className="text-right font-medium text-foreground">
                {task.creator?.full_name || '-'}
              </dd>
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Estimasi Waktu</dt>
              <dd className="font-mono font-semibold text-foreground tabular-nums">
                {Number(task.estimated_hours || 0).toFixed(1)} jam
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Tenggat Waktu</dt>
              <dd className="inline-flex items-center gap-1.5 font-medium text-foreground tabular-nums">
                <Calendar className="size-3.5 text-muted-foreground" />
                {formatDate(task.due_date)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Status</dt>
              <dd>
                <StatusBadge tone={statusMeta.tone} label={statusMeta.label} />
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Penugasan</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {task.assignments_count ?? task.assignments?.length ?? 0} orang
              </dd>
            </div>
          </dl>
        )
      }
      loading={loading}
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
          {!readOnly && task && (
            <Button
              type="button"
              variant="default"
              onClick={() => {
                onOpenChange(false);
                onEdit(task);
              }}
            >
              <Edit3 data-icon="inline-start" className="size-4" />
              Ubah Tugas
            </Button>
          )}
        </>
      }
    >
      {task && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h4 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
              Deskripsi Ruang Lingkup
            </h4>
            <div className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-sm leading-relaxed text-foreground">
              {task.description || 'Tidak ada deskripsi tugas.'}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                Penugasan Terkait
              </h4>
              <span className="text-xs text-muted-foreground tabular-nums">
                {task.assignments_count ?? task.assignments?.length ?? 0} penugasan
              </span>
            </div>

            {task.assignments && task.assignments.length > 0 ? (
              <div className="divide-y divide-border overflow-hidden rounded-[6px] border border-border bg-[var(--ds-surface)]">
                {task.assignments.map((assign) => {
                  const empName = assign.employee?.full_name || `Pegawai #${assign.employee_id}`;
                  const assignMeta =
                    ASSIGNMENT_STATUS_META[assign.status] || ASSIGNMENT_STATUS_META.assigned;
                  return (
                    <div
                      key={assign.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar className="size-7 shrink-0 border border-border">
                          <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                            {getInitials(empName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <span className="truncate text-xs font-medium text-foreground">
                            {empName}
                          </span>
                          {(assign.employee?.employee_code || assign.deadline) && (
                            <span className="inline-flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                              {assign.employee?.employee_code && (
                                <IssueKeyChip code={assign.employee.employee_code} size="sm" />
                              )}
                              {assign.deadline && <span>Tenggat {formatDate(assign.deadline)}</span>}
                            </span>
                          )}
                        </div>
                      </div>
                      <StatusBadge tone={assignMeta.tone} label={assignMeta.label} />
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3 text-xs text-muted-foreground">
                Belum ada pegawai yang ditugaskan pada tugas ini.
              </p>
            )}
          </div>
        </div>
      )}
    </FormSheet>
  );
}
