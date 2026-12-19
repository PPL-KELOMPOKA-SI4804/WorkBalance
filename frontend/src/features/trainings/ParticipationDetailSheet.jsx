import { Calendar, Edit3 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  EmployeeIdentity,
  FormSheet,
  IssueKeyChip,
  StatusBadge,
} from '@/components/workbalance';
import { formatDate } from '@/lib/format';
import { getParticipationStatusMeta } from './trainingUtils';

export function ParticipationDetailSheet({
  open,
  onOpenChange,
  participation,
  loading,
  readOnly,
  onEdit,
}) {
  const statusMeta = participation
    ? getParticipationStatusMeta(participation.status)
    : null;
  const detailNotes = participation?.notes || participation?.training?.description || '';

  return (
    <FormSheet
      open={open && Boolean(participation)}
      onOpenChange={onOpenChange}
      title="Detail Partisipasi Pelatihan"
      description={participation?.training?.title || undefined}
      headerBadge={
        participation && (
          <>
            <IssueKeyChip prefix="PRT" id={participation.id} />
            {statusMeta && (
              <StatusBadge
                status={statusMeta.status}
                tone={statusMeta.tone}
                label={statusMeta.label}
              />
            )}
          </>
        )
      }
      metaTitle="Detail Partisipasi"
      metaPanel={
        participation && (
          <dl className="flex flex-col gap-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Pegawai</dt>
              <dd className="flex items-center gap-1.5 text-right font-medium text-foreground">
                {participation.employee?.employee_code && (
                  <IssueKeyChip
                    code={participation.employee.employee_code}
                    size="sm"
                  />
                )}
                <span>{participation.employee?.full_name || '-'}</span>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Departemen</dt>
              <dd className="flex items-center gap-1.5 text-right font-medium text-foreground">
                {participation.employee?.department?.code && (
                  <IssueKeyChip
                    code={participation.employee.department.code}
                    size="sm"
                  />
                )}
                <span>{participation.employee?.department?.name || '-'}</span>
              </dd>
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Kategori</dt>
              <dd className="text-right font-medium text-foreground">
                <Badge variant="secondary" className="text-xs font-normal">
                  {participation.training?.category || '-'}
                </Badge>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Penyelenggara</dt>
              <dd className="text-right font-medium text-foreground">
                {participation.training?.provider || '-'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Durasi</dt>
              <dd className="font-mono font-semibold text-foreground tabular-nums">
                {Number(participation.training?.duration_hours || 0).toFixed(1)} jam
              </dd>
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Status</dt>
              <dd>
                {statusMeta && (
                  <StatusBadge
                    status={statusMeta.status}
                    tone={statusMeta.tone}
                    label={statusMeta.label}
                  />
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Tanggal Lulus</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {participation.completion_date
                  ? formatDate(participation.completion_date)
                  : 'Belum selesai'}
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
          {!readOnly && participation && (
            <Button
              type="button"
              variant="default"
              onClick={() => {
                const target = participation;
                onOpenChange(false);
                onEdit(target);
              }}
            >
              <Edit3 className="size-4" data-icon="inline-start" />
              Ubah Status
            </Button>
          )}
        </>
      }
    >
      {participation && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5">
            <h4 className="font-heading text-base font-bold tracking-[-0.02em] text-foreground">
              {participation.training?.title || '-'}
            </h4>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="size-3.5 shrink-0" />
                <span>
                  {formatDate(participation.training?.start_date)} s.d.{' '}
                  {formatDate(participation.training?.end_date)}
                </span>
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
              Identitas Peserta
            </h5>
            <div className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5">
              <EmployeeIdentity employee={participation.employee} />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
              Catatan &amp; Deskripsi Program
            </h5>
            <p
              className={
                detailNotes
                  ? 'rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-sm leading-relaxed whitespace-pre-wrap text-foreground'
                  : 'rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-sm leading-relaxed text-muted-foreground'
              }
            >
              {detailNotes || 'Tidak ada catatan tambahan.'}
            </p>
          </div>
        </div>
      )}
    </FormSheet>
  );
}
