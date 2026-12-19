import { Edit3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { FormSheet, IssueKeyChip } from '@/components/workbalance';
import { formatDate } from '@/lib/format';
import { getDailyOvertimeThreshold } from './employeeMeta';

export default function EmploymentTypeDetailSheet({
  employmentType,
  readOnly,
  onClose,
  onEdit,
}) {
  return (
    <FormSheet
      open={Boolean(employmentType)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Detail Jenis Kepegawaian"
      description="Standar hari kerja dan ambang lembur harian sesuai PP No. 35/2021."
      headerBadge={
        employmentType && <IssueKeyChip prefix="TYP" id={employmentType.id} />
      }
      metaTitle="Parameter Jadwal"
      metaPanel={
        employmentType && (
          <dl className="flex flex-col gap-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Hari / Minggu</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {employmentType.work_days_per_week} hari/minggu
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Jam / Minggu</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {employmentType.normal_weekly_hours} jam/minggu
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Jam / Hari</dt>
              <dd className="font-medium text-foreground tabular-nums">
                &gt; {getDailyOvertimeThreshold(employmentType)} jam/hari
              </dd>
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Jumlah Pegawai</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {Number(employmentType.employees_count || 0)} pegawai
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Diperbarui</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {formatDate(employmentType.updated_at)}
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
          {!readOnly && employmentType && (
            <Button
              type="button"
              variant="default"
              onClick={() => onEdit(employmentType)}
            >
              <Edit3 data-icon="inline-start" className="size-4" />
              Ubah Kategori
            </Button>
          )}
        </>
      }
    >
      {employmentType && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <h4 className="font-heading text-base font-bold tracking-[-0.02em] text-foreground">
              {employmentType.name}
            </h4>
            <p className="text-xs text-muted-foreground">
              Acuan standar waktu kerja untuk perhitungan kapasitas dan lembur pegawai.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <h5 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
              Aturan Jam Kerja Normal &amp; PP No. 35/2021
            </h5>
            <div className="flex flex-col gap-2 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-sm leading-relaxed text-foreground">
              <p className="tabular-nums">
                Pola kerja <span className="font-semibold">{employmentType.work_days_per_week} hari/minggu</span>{' '}
                menetapkan batas jam kerja normal sebesar{' '}
                <span className="font-semibold">{getDailyOvertimeThreshold(employmentType)} jam/hari</span>{' '}
                dan{' '}
                <span className="font-semibold">{employmentType.normal_weekly_hours} jam/minggu</span>.
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                Sesuai PP No. 35/2021, jam kerja di atas batas harian tersebut dihitung sebagai lembur harian, sedangkan akumulasi jam mingguan &gt;= 55 jam atau lembur mingguan &gt; 18 jam akan memicu status risiko tinggi.
              </p>
            </div>
          </div>
        </div>
      )}
    </FormSheet>
  );
}
