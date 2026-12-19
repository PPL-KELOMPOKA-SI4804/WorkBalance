import { Edit3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  AssignedEmployeesList,
  FormSheet,
  IssueKeyChip,
  StatusBadge,
} from '@/components/workbalance';
import { formatDate } from '@/lib/format';
import { getLevelTone } from './positionMeta';

export default function PositionDetailSheet({
  position,
  detailLoading,
  detailError,
  onRetry,
  readOnly,
  onClose,
  onEdit,
}) {
  return (
    <FormSheet
      open={Boolean(position)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Detail Jabatan"
      description={
        position
          ? `Informasi posisi dan daftar pegawai pada jabatan ${position.title}.`
          : undefined
      }
      headerBadge={
        position && (
          <>
            <IssueKeyChip prefix="POS" id={position.id} />
            {position.level && (
              <StatusBadge
                tone={getLevelTone(position.level)}
                label={position.level}
                showDot={false}
              />
            )}
            <StatusBadge
              tone={Number(position.employees_count || 0) > 0 ? 'info' : 'neutral'}
              label={
                Number(position.employees_count || 0) > 0
                  ? 'Aktif Direferensikan'
                  : 'Belum Digunakan'
              }
            />
          </>
        )
      }
      metaTitle="Detail Jabatan"
      metaPanel={
        position && (
          <dl className="flex flex-col gap-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Level Jabatan</dt>
              <dd>
                {position.level ? (
                  <StatusBadge
                    tone={getLevelTone(position.level)}
                    label={position.level}
                    showDot={false}
                  />
                ) : (
                  <span className="font-medium text-foreground">-</span>
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Jumlah Pegawai</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {Number(position.employees_count || 0)} pegawai
                {position.active_employees_count != null
                  ? ` (${Number(position.active_employees_count)} aktif)`
                  : ''}
              </dd>
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Dibuat Pada</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {formatDate(position.created_at)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Diperbarui Pada</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {formatDate(position.updated_at)}
              </dd>
            </div>
          </dl>
        )
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            Tutup
          </Button>
          {!readOnly && position && (
            <Button type="button" variant="default" onClick={() => onEdit(position)}>
              <Edit3 data-icon="inline-start" className="size-4" />
              Ubah Jabatan
            </Button>
          )}
        </>
      }
    >
      {position && (
        <div className="flex flex-col gap-5">
          <h4 className="font-heading text-base font-bold tracking-[-0.02em] text-foreground">
            {position.title}
          </h4>

          <div className="flex flex-col gap-2">
            <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
              Deskripsi Tanggung Jawab
            </h5>
            <p className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-sm leading-relaxed text-muted-foreground">
              {position.description || 'Belum ada deskripsi jabatan.'}
            </p>
          </div>

          <AssignedEmployeesList
            title="Pegawai Pada Jabatan Ini"
            employees={position.employees}
            loading={detailLoading}
            error={detailError}
            onRetry={onRetry}
            emptyText="Belum ada pegawai yang terdaftar dengan jabatan ini."
            getSecondaryText={(emp) => emp.department?.name || ''}
          />
        </div>
      )}
    </FormSheet>
  );
}
