import { Edit3 } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { FormSheet, IssueKeyChip, StatusBadge } from '@/components/workbalance';
import { formatDate } from '@/lib/format';
import { getInitials } from '@/lib/navigation';
import {
  TRAINING_DETAIL_PARTICIPATION_META,
  getScheduleMeta,
} from './trainingUtils';

export function TrainingDetailSheet({
  open,
  onOpenChange,
  training,
  loading,
  onEdit,
}) {
  const scheduleMeta = training
    ? getScheduleMeta(training.start_date, training.end_date)
    : null;

  return (
    <FormSheet
      open={open && Boolean(training)}
      onOpenChange={onOpenChange}
      title="Detail Program Pelatihan"
      description={
        training
          ? `${training.provider} · ${Number(training.duration_hours || 0).toFixed(1)} jam`
          : undefined
      }
      headerBadge={
        training && (
          <>
            <IssueKeyChip prefix="TRN" id={training.id} />
            {scheduleMeta && (
              <StatusBadge tone={scheduleMeta.tone} label={scheduleMeta.label} />
            )}
          </>
        )
      }
      metaTitle="Informasi Program"
      metaPanel={
        training && (
          <dl className="flex flex-col gap-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Kategori</dt>
              <dd className="text-right font-medium text-foreground">
                <Badge variant="secondary" className="text-xs">
                  {training.category}
                </Badge>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Penyelenggara</dt>
              <dd className="text-right font-medium text-foreground">
                {training.provider}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Durasi</dt>
              <dd className="font-mono font-semibold text-foreground tabular-nums">
                {Number(training.duration_hours || 0).toFixed(1)} jam
              </dd>
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Tanggal Mulai</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {formatDate(training.start_date)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Tanggal Selesai</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {formatDate(training.end_date)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Jumlah Peserta</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {training.participations_count ?? training.participations?.length ?? 0}{' '}
                peserta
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
          {training && (
            <Button
              type="button"
              variant="default"
              onClick={() => {
                const target = training;
                onOpenChange(false);
                onEdit(target);
              }}
            >
              <Edit3 data-icon="inline-start" className="size-4" />
              Ubah Pelatihan
            </Button>
          )}
        </>
      }
    >
      {training && (
        <div className="flex flex-col gap-5">
          <h4 className="font-heading text-base font-bold tracking-[-0.02em] text-foreground">
            {training.title}
          </h4>

          <div className="flex flex-col gap-2">
            <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
              Deskripsi Program
            </h5>
            <p className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-sm leading-relaxed text-muted-foreground">
              {training.description || 'Belum ada deskripsi program pelatihan.'}
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                Peserta Terdaftar
              </h5>
              <Badge variant="outline" className="text-xs tabular-nums">
                {training.participations_count ?? training.participations?.length ?? 0}{' '}
                peserta
              </Badge>
            </div>

            {training.participations && training.participations.length > 0 ? (
              <ul className="divide-y divide-border overflow-hidden rounded-[6px] border border-border bg-[var(--ds-surface)]">
                {training.participations.map((part) => {
                  const statusMeta = TRAINING_DETAIL_PARTICIPATION_META[part.status] || {
                    status: part.status,
                    label: part.status,
                  };
                  const empName =
                    part.employee?.full_name || `Pegawai #${part.employee_id}`;
                  const deptName = part.employee?.department?.name || '-';
                  return (
                    <li
                      key={part.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar className="size-8 shrink-0 border border-border">
                          <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                            {getInitials(empName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <span
                            className="truncate font-medium text-foreground"
                            title={empName}
                          >
                            {empName}
                          </span>
                          <span className="inline-flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                            {part.employee?.employee_code && (
                              <IssueKeyChip code={part.employee.employee_code} size="sm" />
                            )}
                            <span className="truncate" title={deptName}>
                              {deptName}
                            </span>
                          </span>
                        </div>
                      </div>
                      <StatusBadge
                        status={statusMeta.status}
                        tone={statusMeta.tone}
                        label={statusMeta.label}
                      />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] py-6 text-center text-xs text-muted-foreground">
                Belum ada pegawai yang didaftarkan ke program pelatihan ini.
              </p>
            )}
          </div>
        </div>
      )}
    </FormSheet>
  );
}
