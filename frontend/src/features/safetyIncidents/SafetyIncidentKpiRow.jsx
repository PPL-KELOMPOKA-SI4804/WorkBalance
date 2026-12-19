import { Skeleton } from '@/components/ui/skeleton';
import { KpiStatCard } from '@/components/workbalance';

export function SafetyIncidentKpiRow({ loading, summary }) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className="h-32 rounded-[8px]" />
        ))}
      </div>
    );
  }

  const safetyScore = Number(summary.safety_score ?? 100);
  const resolutionRate = Number(summary.resolution_rate ?? 100);
  const severeCount = Number(summary.severe_count ?? 0);

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiStatCard
        label="Total Insiden K3"
        value={summary.total ?? 0}
        unit="insiden"
        hint={`${summary.reported ?? 0} dilaporkan · ${summary.investigating ?? 0} investigasi`}
      />

      <KpiStatCard
        label="Skor Keselamatan K3"
        value={safetyScore.toFixed(1)}
        statusTone={
          safetyScore >= 75 ? 'success' : safetyScore >= 50 ? 'warning' : 'danger'
        }
        statusLabel={`Penalti berat ${Number(
          summary.severity_penalty_score ?? 100
        ).toFixed(0)} / 100`}
      />

      <KpiStatCard
        label="Insiden Berat"
        value={severeCount}
        unit="kasus"
        statusTone={severeCount > 0 ? 'danger' : 'success'}
        statusLabel={`${summary.moderate_count ?? 0} sedang · ${summary.minor_count ?? 0} ringan`}
      />

      <KpiStatCard
        label="Tingkat Penyelesaian"
        value={`${resolutionRate.toFixed(1)}%`}
        statusTone={resolutionRate >= 75 ? 'success' : 'warning'}
        statusLabel={`${summary.resolved ?? 0} selesai ditangani`}
      />
    </section>
  );
}
