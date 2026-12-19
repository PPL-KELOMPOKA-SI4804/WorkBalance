import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { formatScore } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import {
  AnimatedNumber,
  FormSheet,
  IssueKeyChip,
  StatusBadge,
} from '@/components/workbalance';

export default function EmployeeRiskDetailSheet({
  employee,
  routePrefix,
  onClose,
}) {
  const subIndicators = employee
    ? [
        {
          label: 'Waktu Kerja Mingguan',
          score: employee.weekly_hours_score,
          note: `${formatScore(employee.weekly_hours_total || 0, '0.0', 1)}j aktual (sehat <= 40j · kritis >= 55j)`,
        },
        {
          label: 'Lembur',
          score: employee.overtime_score,
          note: `${employee.overtime_days_count} hari · total ${formatScore(
            employee.overtime_hours_total || 0,
            '0.0',
            1
          )}j (maks harian ${formatScore(employee.max_daily_overtime_hours || 0, '0.0', 1)}j)`,
        },
        {
          label: 'Beban Tugas vs Kapasitas',
          score: employee.task_load_score,
          note: `Tugas ${formatScore(
            employee.active_estimated_hours || 0,
            '0.0',
            1
          )}j / kapasitas ${formatScore(
            employee.available_capacity_hours || 0,
            '0.0',
            1
          )}j (cuti ${formatScore(employee.approved_leave_hours || 0, '0.0', 1)}j)`,
        },
        {
          label: 'Tekanan Tenggat',
          score: employee.deadline_pressure_score,
          note: `${employee.urgent_assignments_count} dari ${employee.active_assignments_count} tugas aktif tenggat <= 7h`,
        },
      ]
    : [];

  return (
    <FormSheet
      open={Boolean(employee)}
      onOpenChange={(open) => !open && onClose()}
      title="Rincian Sub-Indikator Beban Kerja"
      description={
        employee
          ? `${employee.full_name} · ${employee.department?.name || '-'}`
          : undefined
      }
      headerBadge={
        employee && (
          <>
            {employee.employee_code && (
              <IssueKeyChip code={employee.employee_code} />
            )}
            <StatusBadge status={employee.risk_category} />
            {employee.is_overridden && (
              <StatusBadge status="override" appearance="bold" />
            )}
          </>
        )
      }
      metaTitle="Detail Pegawai"
      metaPanel={
        employee && (
          <dl className="flex flex-col gap-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Pegawai</dt>
              <dd className="text-right font-medium text-foreground">
                {employee.full_name}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Departemen</dt>
              <dd className="text-right font-medium text-foreground">
                {employee.department?.name || '-'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Jabatan</dt>
              <dd className="text-right font-medium text-foreground">
                {employee.position_title || '-'}
              </dd>
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Skor Akhir</dt>
              <dd className="font-mono font-semibold text-foreground tabular-nums">
                {formatScore(employee.final_score || 0, '0.0', 1)} / 100
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Jam Mingguan</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {formatScore(employee.weekly_hours_total || 0, '0.0', 1)} /{' '}
                {formatScore(employee.normal_weekly_hours || 0, '0', 0)}j
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Total Lembur</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {formatScore(employee.overtime_hours_total || 0, '0.0', 1)}j
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Tugas Aktif</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {employee.active_assignments_count} tugas
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Tenggat Lewat</dt>
              <dd
                className={
                  employee.overdue_assignments_count > 0
                    ? 'font-semibold text-danger tabular-nums'
                    : 'font-medium text-foreground tabular-nums'
                }
              >
                {employee.overdue_assignments_count} tugas
              </dd>
            </div>
          </dl>
        )
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Tutup
          </Button>
          <Button variant="default" asChild>
            <Link to={`${routePrefix}/task-assignments`}>
              Kelola Penugasan
              <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
        </>
      }
    >
      {employee && (
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-4 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-4">
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">Skor Workload Risk</span>
              <div className="flex items-baseline gap-1.5">
                <AnimatedNumber
                  value={Number(employee.final_score || 0)}
                  decimals={1}
                  className="text-3xl leading-none font-bold tracking-[-0.03em] text-foreground tabular-nums"
                />
                <span className="text-xs text-muted-foreground">/ 100</span>
              </div>
            </div>
            <StatusBadge
              status={employee.is_overridden ? 'override' : employee.risk_category}
              appearance={employee.is_overridden ? 'bold' : 'subtle'}
            />
          </div>

          <div className="flex flex-col gap-4">
            {subIndicators.map((sub) => (
              <div key={sub.label} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">{sub.label}</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {formatScore(sub.score || 0, '0.0', 1)}
                  </span>
                </div>
                <Progress
                  value={Math.min(100, Math.max(0, Number(sub.score || 0)))}
                  className="h-1.5"
                />
                <p className="text-xs text-muted-foreground tabular-nums">{sub.note}</p>
              </div>
            ))}
          </div>

          {employee.priority_reason && (
            <div className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3 text-xs leading-relaxed text-muted-foreground">
              <strong className="font-semibold text-foreground">Catatan: </strong>
              {employee.priority_reason}
            </div>
          )}
        </div>
      )}
    </FormSheet>
  );
}
