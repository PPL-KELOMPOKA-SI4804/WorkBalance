import { Calendar, Printer } from 'lucide-react';
import { formatDateTime, formatMonth } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { IssueKeyChip, KpiStatCard, StatusBadge } from '@/components/workbalance';

export function ReportExecutiveHeader({ meta, exec, printedAt }) {
  const dwScore = Number(exec.avg_decent_work_score || 0);
  const riskScore = Number(exec.avg_workload_risk_score || 0);
  const safetyScore = Number(exec.safety_score ?? 100);

  return (
    <>
      <section className="flex flex-col gap-3 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-5 shadow-[var(--ds-shadow-raised)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              {meta.report_code && (
                <IssueKeyChip code={meta.report_code} tone="info" />
              )}
              <Badge variant="secondary" className="text-xs font-normal">
                {meta.scope_label}
              </Badge>
            </div>
            <h2 className="mt-1 font-heading text-lg font-semibold tracking-[-0.02em] text-foreground">
              {meta.title}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Calendar className="size-3.5" />
                Periode {meta.period_month ? formatMonth(meta.period_month) : '-'}
              </span>
              <span>·</span>
              <span>Departemen: {meta.scope_label || 'Seluruh Departemen'}</span>
              <span>·</span>
              <span>Disusun oleh {meta.generated_by?.name || '-'} ({formatDateTime(meta.generated_at)})</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Printer className="size-3.5" />
                Tanggal Cetak: {formatDateTime(printedAt || meta.generated_at)}
              </span>
            </div>
          </div>

          <StatusBadge status={exec.decent_work_status} />
        </div>

        {meta.notes && (
          <div className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-xs text-foreground">
            <span className="font-semibold">Catatan Eksekutif: </span>
            <span>{meta.notes}</span>
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiStatCard
          label="Decent Work Score"
          value={dwScore.toFixed(1)}
          status={exec.decent_work_status}
          hint={`${exec.departments_count ?? 0} departemen · ${
            exec.active_employees_count ?? 0
          } pegawai aktif`}
        />

        <KpiStatCard
          label="Rata-Rata Workload Risk"
          value={riskScore.toFixed(1)}
          status={exec.workload_risk_category}
          hint={`${exec.high_risk_employees_count ?? 0} risiko tinggi · ${
            exec.overridden_employees_count ?? 0
          } override PP 35`}
        />

        <KpiStatCard
          label="Skor K3 & Resolusi Isu"
          value={safetyScore.toFixed(1)}
          statusTone={safetyScore >= 75 ? 'success' : 'warning'}
          statusLabel={`${exec.safety_incidents_total ?? 0} insiden · ${
            exec.workplace_issues_resolution_rate ?? 100
          }% isu selesai`}
        />

        <KpiStatCard
          label="Survei & Kompetensi"
          value={`${Number(exec.survey_participation_rate || 0).toFixed(1)}%`}
          statusTone="info"
          statusLabel={`WLB ${Number(exec.avg_work_life_balance_score || 0).toFixed(
            1
          )}/5 · ${Number(exec.competency_target_achievement_rate || 0).toFixed(
            1
          )}% target kompetensi`}
        />
      </section>
    </>
  );
}
