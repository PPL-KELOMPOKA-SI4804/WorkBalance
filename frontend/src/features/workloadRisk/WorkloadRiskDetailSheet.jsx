import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { formatDate, formatWeek, formatWeekStart } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AnimatedNumber,
  FormSheet,
  IssueKeyChip,
  StatusBadge,
} from '@/components/workbalance';
import { buildDetailSubIndicators, formatNumber } from './workloadRiskUtils';

export function WorkloadRiskDetailSheet({
  open,
  onOpenChange,
  selectedRisk,
  detailLoading,
  isEmployee,
  routePrefix,
}) {
  const detailSubIndicators = selectedRisk ? buildDetailSubIndicators(selectedRisk) : [];

  return (
    <FormSheet
      open={open && Boolean(selectedRisk)}
      onOpenChange={onOpenChange}
      title={
        selectedRisk
          ? `Diagnostik Risiko · ${formatWeekStart(selectedRisk.period_week)}`
          : 'Diagnostik'
      }
      description={
        selectedRisk
          ? `${selectedRisk.employee?.full_name || '-'} · ${
              selectedRisk.employee?.department?.name || '-'
            }`
          : undefined
      }
      headerBadge={
        selectedRisk && (
          <>
            {selectedRisk.employee?.employee_code && (
              <IssueKeyChip code={selectedRisk.employee.employee_code} />
            )}
            <StatusBadge status={selectedRisk.risk_category} />
            {selectedRisk.is_overridden && (
              <StatusBadge status="override" appearance="bold" />
            )}
          </>
        )
      }
      metaTitle="Ringkasan Risiko"
      metaPanel={
        selectedRisk && (
          <dl className="flex flex-col gap-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Pegawai</dt>
              <dd className="text-right font-medium text-foreground">
                {selectedRisk.employee?.full_name || '-'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Departemen</dt>
              <dd className="text-right font-medium text-foreground">
                {selectedRisk.employee?.department?.name || '-'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Periode Minggu</dt>
              <dd className="text-right font-medium text-foreground tabular-nums">
                {formatWeek(selectedRisk.period_week)}
              </dd>
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Skor Akhir</dt>
              <dd className="font-mono font-semibold text-foreground tabular-nums">
                {formatNumber(selectedRisk.final_score, 2)} / 100
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Jam Aktual / Normal</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {formatNumber(selectedRisk.metrics?.weekly_hours_total, 1)} /{' '}
                {formatNumber(selectedRisk.metrics?.normal_weekly_hours, 0)}j
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Lembur Mingguan</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {formatNumber(selectedRisk.metrics?.overtime_hours_total, 1)}j
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Beban / Kapasitas</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {formatNumber(selectedRisk.metrics?.active_estimated_hours, 1)} /{' '}
                {formatNumber(selectedRisk.metrics?.available_capacity_hours, 1)}j
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Tenggat &lt;= 7 Hari</dt>
              <dd className="font-medium text-foreground tabular-nums">
                {selectedRisk.metrics?.urgent_assignments_count ?? 0} dari{' '}
                {selectedRisk.metrics?.active_assignments_count ?? 0}
              </dd>
            </div>
          </dl>
        )
      }
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
          <Button variant="default" asChild>
            <Link
              to={isEmployee ? `${routePrefix}/work-logs` : `${routePrefix}/task-assignments`}
            >
              {isEmployee ? 'Buka Log Kerja' : 'Kelola Penugasan'}
              <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
        </>
      }
    >
      {selectedRisk && (
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-4 rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-4">
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">
                Periode {formatWeek(selectedRisk.period_week)}
              </span>
              <div className="flex items-baseline gap-1.5">
                <AnimatedNumber
                  value={Number(selectedRisk.final_score || 0)}
                  decimals={2}
                  className="text-3xl leading-none font-bold tracking-[-0.03em] text-foreground tabular-nums"
                />
                <span className="text-xs text-muted-foreground">/ 100</span>
              </div>
            </div>
            <StatusBadge
              status={selectedRisk.is_overridden ? 'override' : selectedRisk.risk_category}
              appearance={selectedRisk.is_overridden ? 'bold' : 'subtle'}
            />
          </div>

          {selectedRisk.override_reasons?.length > 0 && (
            <div className="flex flex-col gap-1.5 rounded-[6px] border border-danger-border bg-danger-subtle p-3.5 text-xs text-danger">
              <p className="font-semibold">Pemicu Override PP No. 35/2021:</p>
              <ul className="list-disc pl-4">
                {selectedRisk.override_reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
            {detailSubIndicators.map((item) => (
              <div key={item.label} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">{item.label}</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {formatNumber(item.score, 2)}
                  </span>
                </div>
                <Progress
                  value={Math.min(100, Math.max(0, Number(item.score || 0)))}
                  className="h-1.5"
                />
                <p className="text-xs text-muted-foreground tabular-nums">{item.note}</p>
              </div>
            ))}
          </div>

          <Separator />

          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground">Penugasan Aktif</span>
              {Array.isArray(selectedRisk.active_assignments) && (
                <span className="text-muted-foreground tabular-nums">
                  {selectedRisk.active_assignments.length} tugas
                </span>
              )}
            </div>

            {detailLoading && !Array.isArray(selectedRisk.active_assignments) ? (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-9 w-full rounded-[6px]" />
                <Skeleton className="h-9 w-full rounded-[6px]" />
              </div>
            ) : !selectedRisk.active_assignments?.length ? (
              <p className="text-xs text-muted-foreground">Tidak ada penugasan aktif.</p>
            ) : (
              <div className="divide-y divide-border overflow-hidden rounded-[6px] border border-border">
                {selectedRisk.active_assignments.map((assign) => (
                  <div
                    key={assign.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs transition-colors hover:bg-hover-surface/70"
                  >
                    <span className="truncate font-medium text-foreground">
                      {assign.task?.title || `Penugasan #${assign.id}`}
                    </span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {formatNumber(assign.task?.estimated_hours, 1)}j ·{' '}
                      {formatDate(assign.deadline)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {selectedRisk.recommendation_note && (
            <div className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3 text-xs leading-relaxed text-muted-foreground">
              <strong className="font-semibold text-foreground">Rekomendasi: </strong>
              {selectedRisk.recommendation_note}
            </div>
          )}
        </div>
      )}
    </FormSheet>
  );
}
