import { Calendar, ClipboardCheck, Edit3 } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { FormSheet, IssueKeyChip, StatusBadge } from '@/components/workbalance';
import { formatDate } from '@/lib/format';
import { getInitials } from '@/lib/navigation';
import {
  ASSIGNMENT_STATUS_META,
  PRIORITY_META,
  getAssignmentDeadlineBadge,
} from './taskAssignmentMeta';

export default function TaskAssignmentDetailSheet({
  open,
  onOpenChange,
  assignment,
  loading,
  readOnly,
  onEdit,
}) {
  const statusMeta = assignment
    ? ASSIGNMENT_STATUS_META[assignment.status] || ASSIGNMENT_STATUS_META.assigned
    : ASSIGNMENT_STATUS_META.assigned;
  const priorityMeta = assignment
    ? PRIORITY_META[assignment.task?.priority] || PRIORITY_META.medium
    : PRIORITY_META.medium;
  const deadlineHint = assignment
    ? getAssignmentDeadlineBadge(assignment.deadline, assignment.status)
    : null;

  return (
    <FormSheet
      open={open && Boolean(assignment)}
      onOpenChange={onOpenChange}
      title={assignment?.task?.title || 'Detail Penugasan'}
      description={
        assignment
          ? `${assignment.employee?.full_name || '-'} · Tenggat ${formatDate(assignment.deadline)}`
          : undefined
      }
      headerBadge={
        assignment && (
          <>
            <IssueKeyChip prefix="ASG" id={assignment.id} icon={ClipboardCheck} tone="info" />
            <StatusBadge tone={statusMeta.tone} label={statusMeta.label} />
            <StatusBadge tone={priorityMeta.tone} label={`Prioritas ${priorityMeta.label}`} />
            {deadlineHint && <StatusBadge tone={deadlineHint.tone} label={deadlineHint.text} />}
          </>
        )
      }
      metaTitle="Detail Penugasan"
      metaPanel={
        assignment && (
          <div className="flex flex-col gap-4 text-xs">
            <div className="flex items-center gap-3">
              <Avatar className="size-8 shrink-0 border border-border">
                <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                  {getInitials(assignment.employee?.full_name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-[11px] text-muted-foreground">Pegawai Penerima</span>
                <span className="truncate font-medium text-foreground">
                  {assignment.employee?.full_name || '-'}
                </span>
                {assignment.employee?.employee_code && (
                  <IssueKeyChip code={assignment.employee.employee_code} size="sm" />
                )}
              </div>
            </div>

            <Separator />

            <dl className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Departemen</dt>
                <dd className="flex items-center gap-1.5 text-right font-medium text-foreground">
                  {assignment.task?.department?.code && (
                    <IssueKeyChip code={assignment.task.department.code} size="sm" />
                  )}
                  <span>{assignment.task?.department?.name || '-'}</span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Estimasi Beban</dt>
                <dd className="font-mono font-semibold text-foreground tabular-nums">
                  {Number(assignment.task?.estimated_hours || 0).toFixed(1)} jam
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Tenggat Penugasan</dt>
                <dd className="inline-flex items-center gap-1.5 font-medium text-foreground tabular-nums">
                  <Calendar className="size-3.5 text-muted-foreground" />
                  {formatDate(assignment.deadline)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Ditugaskan Oleh</dt>
                <dd className="text-right font-medium text-foreground">
                  {assignment.assigner?.full_name || '-'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Tanggal Penugasan</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {formatDate(assignment.assigned_at)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Riwayat Work Log</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {assignment.work_logs_count ?? 0} catatan
                </dd>
              </div>
            </dl>
          </div>
        )
      }
      loading={loading}
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
          {!readOnly && assignment && (
            <Button
              type="button"
              variant="default"
              onClick={() => {
                onOpenChange(false);
                onEdit(assignment);
              }}
            >
              <Edit3 data-icon="inline-start" className="size-4" />
              Ubah Penugasan
            </Button>
          )}
        </>
      }
    >
      {assignment && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h4 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
              Ruang Lingkup Tugas
            </h4>
            <div className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-sm leading-relaxed text-foreground">
              {assignment.task?.description || 'Tidak ada deskripsi tambahan.'}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                Ringkasan Aktivitas Work Log
              </h4>
              <span className="text-xs text-muted-foreground tabular-nums">
                {assignment.work_logs_count ?? 0} catatan
              </span>
            </div>
            <p className="rounded-[6px] border border-border bg-[var(--ds-surface)] p-3.5 text-xs leading-relaxed text-muted-foreground">
              {Number(assignment.work_logs_count || 0) > 0
                ? `Terdapat ${assignment.work_logs_count} catatan jam kerja aktual pada penugasan ini.`
                : 'Belum ada work log yang dicatat untuk penugasan ini.'}
            </p>
          </div>
        </div>
      )}
    </FormSheet>
  );
}
