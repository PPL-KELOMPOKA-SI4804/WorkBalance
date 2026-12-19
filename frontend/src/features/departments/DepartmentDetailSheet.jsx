import { Edit3 } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { AssignedEmployeesList, FormSheet, IssueKeyChip, StatusBadge } from '@/components/workbalance';
import { formatDate } from '@/lib/format';
import { getInitials } from '@/lib/navigation';

export default function DepartmentDetailSheet({
  department,
  detailLoading,
  detailError,
  onRetry,
  readOnly,
  onClose,
  onEdit,
}) {
  return (
    <FormSheet
      open={Boolean(department)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Detail Departemen"
      description={department ? `Ringkasan struktur unit ${department.name}.` : undefined}
      headerBadge={
        department && (
          <>
            <IssueKeyChip code={department.code} />
            <StatusBadge
              tone={department.manager ? 'success' : 'warning'}
              label={department.manager ? 'Memiliki Manajer' : 'Belum Ada Manajer'}
            />
          </>
        )
      }
      metaTitle="Ringkasan Departemen"
      metaPanel={
        department && (
          <dl className="flex flex-col gap-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Kode Departemen</dt>
              <dd>
                <IssueKeyChip code={department.code} size="sm" />
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Manajer</dt>
              <dd className="flex items-center gap-1.5 text-right font-medium text-foreground">
                {department.manager ? (
                  <>
                    {department.manager.employee_code && (
                      <IssueKeyChip code={department.manager.employee_code} size="sm" />
                    )}
                    <span>{department.manager.full_name}</span>
                  </>
                ) : (
                  <StatusBadge tone="warning" label="Belum Ditentukan" />
                )}
              </dd>
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Jumlah Pegawai</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {Number(department.employees_count || 0)} pegawai
                {department.active_employees_count != null
                  ? ` (${Number(department.active_employees_count)} aktif)`
                  : ''}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Jumlah Tugas</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {Number(department.tasks_count || 0)} tugas
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Dibuat Pada</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {formatDate(department.created_at)}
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
          {!readOnly && department && (
            <Button type="button" variant="default" onClick={() => onEdit(department)}>
              <Edit3 data-icon="inline-start" className="size-4" />
              Ubah Departemen
            </Button>
          )}
        </>
      }
    >
      {department && (
        <div className="flex flex-col gap-5">
          <h4 className="font-heading text-base font-bold tracking-[-0.02em] text-foreground">
            {department.name}
          </h4>

          <div className="flex flex-col gap-2">
            <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
              Deskripsi Unit / Fungsi
            </h5>
            <p className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-sm leading-relaxed text-muted-foreground">
              {department.description || 'Belum ada deskripsi departemen.'}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
              Manajer Departemen
            </h5>
            {department.manager ? (
              <div className="flex items-center gap-3 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] px-3.5 py-3">
                <Avatar className="size-9 shrink-0 border border-border">
                  <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                    {getInitials(department.manager.full_name)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="truncate text-sm font-medium text-foreground">
                    {department.manager.full_name}
                  </span>
                  <span className="inline-flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    {department.manager.employee_code && (
                      <IssueKeyChip code={department.manager.employee_code} size="sm" />
                    )}
                    {department.manager.position?.title && (
                      <span>{department.manager.position.title}</span>
                    )}
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3">
                <StatusBadge tone="warning" label="Belum Ditentukan" />
              </div>
            )}
          </div>

          <Separator />

          <AssignedEmployeesList
            title="Pegawai Pada Departemen Ini"
            employees={department.employees}
            loading={detailLoading}
            error={detailError}
            onRetry={onRetry}
            emptyText="Belum ada pegawai yang terdaftar di departemen ini."
            getSecondaryText={(emp) => emp.position?.title || ''}
          />
        </div>
      )}
    </FormSheet>
  );
}
