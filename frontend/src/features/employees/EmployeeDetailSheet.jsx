import { Edit3 } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { FormSheet, IssueKeyChip, StatusBadge } from '@/components/workbalance';
import { formatDate } from '@/lib/format';
import { getInitials, ROLE_LABELS, ROLE_TONES } from '@/lib/navigation';
import { getDailyOvertimeThreshold } from './employeeMeta';

export default function EmployeeDetailSheet({
  employee,
  readOnly,
  onClose,
  onEdit,
}) {
  return (
    <FormSheet
      open={Boolean(employee)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Detail Pegawai"
      description={
        employee ? `Profil kepegawaian dan informasi akun ${employee.full_name}.` : undefined
      }
      headerBadge={
        employee && (
          <>
            <IssueKeyChip code={employee.employee_code} />
            <StatusBadge
              status={employee.status === 'active' ? 'active' : 'inactive'}
            />
          </>
        )
      }
      metaTitle="Informasi Kepegawaian"
      metaPanel={
        employee && (
          <dl className="flex flex-col gap-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Peran</dt>
              <dd className="text-right font-medium text-foreground">
                {employee.user_account?.role ? (
                  <StatusBadge
                    tone={ROLE_TONES[employee.user_account.role] || 'neutral'}
                    label={
                      ROLE_LABELS[employee.user_account.role] ||
                      employee.user_account.role
                    }
                    showDot={false}
                  />
                ) : (
                  'Belum memiliki akun'
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Departemen</dt>
              <dd className="flex items-center gap-1.5 text-right font-medium text-foreground">
                {employee.department?.code && (
                  <IssueKeyChip code={employee.department.code} size="sm" />
                )}
                <span>{employee.department?.name || '-'}</span>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Jabatan</dt>
              <dd className="text-right font-medium text-foreground">
                {employee.position?.title || '-'}
                {employee.position?.level ? ` · ${employee.position.level}` : ''}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Jenis Kepegawaian</dt>
              <dd className="text-right font-medium text-foreground">
                {employee.employment_type?.name || '-'}
              </dd>
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Tanggal Bergabung</dt>
              <dd className="text-right font-medium text-foreground tabular-nums">
                {formatDate(employee.join_date)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Status</dt>
              <dd>
                <StatusBadge
                  status={employee.status === 'active' ? 'active' : 'inactive'}
                />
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
          {!readOnly && employee && (
            <Button
              type="button"
              variant="default"
              onClick={() => onEdit(employee)}
            >
              <Edit3 data-icon="inline-start" className="size-4" />
              Ubah Pegawai
            </Button>
          )}
        </>
      }
    >
      {employee && (
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-3.5 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5">
            <Avatar className="size-11 shrink-0 border border-border">
              <AvatarFallback className="bg-[var(--ds-background-selected)] text-sm font-semibold text-[var(--ds-text-selected)]">
                {getInitials(employee.full_name, employee.user_account?.email)}
              </AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-col gap-1">
              <h4 className="truncate font-heading text-base font-bold tracking-[-0.02em] text-foreground">
                {employee.full_name}
              </h4>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <IssueKeyChip code={employee.employee_code} size="sm" />
                {employee.position?.title && (
                  <span className="truncate">{employee.position.title}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
              Akun &amp; Akses
            </h5>
            <dl className="grid grid-cols-1 gap-4 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-sm sm:grid-cols-2">
              <div className="flex flex-col gap-0.5">
                <dt className="text-xs text-muted-foreground">Email Akun</dt>
                <dd className="break-all font-medium text-foreground">
                  {employee.user_account?.email || 'Tanpa akun login'}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-xs text-muted-foreground">Status Akun / Peran</dt>
                <dd className="font-medium text-foreground">
                  {employee.user_account?.role
                    ? ROLE_LABELS[employee.user_account.role] ||
                      employee.user_account.role
                    : 'Belum memiliki akun'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-col gap-2">
            <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
              Ringkasan Struktur Kerja
            </h5>
            <dl className="grid grid-cols-1 gap-4 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-sm sm:grid-cols-2">
              <div className="flex flex-col gap-0.5">
                <dt className="text-xs text-muted-foreground">Standar Jam Mingguan</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {employee.employment_type
                    ? `${employee.employment_type.work_days_per_week} hari/minggu · ${employee.employment_type.normal_weekly_hours} jam/minggu`
                    : '-'}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-xs text-muted-foreground">Ambang Lembur Harian</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {employee.employment_type
                    ? `> ${getDailyOvertimeThreshold(employee.employment_type)} jam/hari`
                    : '-'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </FormSheet>
  );
}
