import { Activity, AlertTriangle, ShieldAlert, Users } from 'lucide-react';
import { formatWeek } from '@/lib/format';
import { Skeleton } from '@/components/ui/skeleton';
import { KpiStatCard } from '@/components/workbalance';
import { formatNumber } from './workloadRiskUtils';

export function WorkloadRiskKpiGrid({
  loading,
  isEmployee,
  risks,
  summary,
  filtersMeta,
  avgFinal,
  avgCategory,
}) {
  if (loading && risks.length === 0) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className="h-32 rounded-[8px]" />
        ))}
      </div>
    );
  }

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiStatCard
        label={isEmployee ? 'Skor Risiko Saya' : 'Rata-rata Risiko Tim'}
        value={formatNumber(avgFinal, 1)}
        unit="/ 100"
        icon={Activity}
        status={avgCategory}
      />

      <KpiStatCard
        label={isEmployee ? 'Kategori Risiko' : 'Risiko Tinggi'}
        value={
          isEmployee
            ? risks[0]?.risk_category === 'high'
              ? 'Tinggi'
              : risks[0]?.risk_category === 'medium'
                ? 'Sedang'
                : 'Rendah'
            : (summary.high_risk_count ?? 0)
        }
        unit={isEmployee ? undefined : 'pegawai'}
        icon={ShieldAlert}
        hint={
          isEmployee
            ? formatWeek(filtersMeta.period_week)
            : `Dari ${summary.total_employees ?? 0} pegawai aktif`
        }
      />

      <KpiStatCard
        label="Override PP 35/2021"
        value={summary.overridden_count ?? 0}
        unit="kasus"
        icon={AlertTriangle}
        status={(summary.overridden_count ?? 0) > 0 ? 'danger' : 'info'}
        statusLabel={(summary.overridden_count ?? 0) > 0 ? 'Redistribusi' : 'Terkendali'}
      />

      <KpiStatCard
        label={isEmployee ? 'Jam Aktual / Estimasi' : 'Sedang / Rendah'}
        value={
          isEmployee
            ? `${formatNumber(summary.total_weekly_hours, 1)}j`
            : `${summary.medium_risk_count ?? 0} / ${summary.low_risk_count ?? 0}`
        }
        unit={
          isEmployee
            ? `/ ${formatNumber(summary.total_active_estimated_hours, 0)}j`
            : 'pegawai'
        }
        icon={Users}
        hint={isEmployee ? 'Log minggu ini' : 'Skor 40-69 · < 40'}
      />
    </section>
  );
}
