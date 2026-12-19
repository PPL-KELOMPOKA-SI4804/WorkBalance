import { formatMonth } from '@/lib/format';
import { Skeleton } from '@/components/ui/skeleton';
import { KpiStatCard } from '@/components/workbalance';
import { formatDelta } from './analyticsUtils';

export function AnalyticsKpiGrid({ loading, summary }) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className="h-32 rounded-[8px]" />
        ))}
      </div>
    );
  }

  const dwScore = Number(summary.latest_decent_work_score || 0);
  const dwDelta = Number(summary.decent_work_delta || 0);
  const riskScore = Number(summary.latest_workload_risk || 0);
  const riskDelta = Number(summary.workload_risk_delta || 0);

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiStatCard
        label="Decent Work Score"
        value={dwScore.toFixed(1)}
        statusTone={dwScore >= 75 ? 'success' : dwScore >= 50 ? 'warning' : 'danger'}
        statusLabel={`Delta ${formatDelta(dwDelta)} vs ${
          summary.previous_period ? formatMonth(summary.previous_period) : '-'
        }`}
      />

      <KpiStatCard
        label="Rata-Rata Workload Risk"
        value={riskScore.toFixed(1)}
        statusTone={riskScore >= 70 ? 'danger' : riskScore >= 40 ? 'warning' : 'success'}
        statusLabel={`Delta ${formatDelta(riskDelta)} vs periode lalu`}
      />

      <KpiStatCard
        label="Risiko Tinggi Terbaru"
        value={summary.total_high_risk_latest ?? 0}
        unit="pegawai"
        statusTone={(summary.total_high_risk_latest ?? 0) > 0 ? 'danger' : 'success'}
        statusLabel={`${summary.total_overridden_latest ?? 0} Override PP 35/2021`}
      />

      <KpiStatCard
        label="Arah Tren Departemen"
        value={summary.improving_departments_count ?? 0}
        unit="membaik"
        statusTone="info"
        statusLabel={`${summary.stable_departments_count ?? 0} stabil · ${
          summary.declining_departments_count ?? 0
        } perlu perhatian`}
      />
    </section>
  );
}
