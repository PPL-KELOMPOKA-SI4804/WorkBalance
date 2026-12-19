import { Skeleton } from '@/components/ui/skeleton';
import { KpiStatCard } from '@/components/workbalance';

export function CompetencyKpiRow({ loading, summary, isEmployeeMode }) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className="h-32 rounded-[8px]" />
        ))}
      </div>
    );
  }

  const achievementRate = Number(summary.target_achievement_rate || 0);
  const criticalCount = Number(summary.critical_gap_count || 0);

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiStatCard
        label="Total Penilaian"
        value={summary.total ?? 0}
        unit="catatan"
        hint={
          isEmployeeMode
            ? 'Kompetensi pribadi tercatat'
            : `${summary.assessed_employees_count ?? 0} pegawai ternilai`
        }
      />

      <KpiStatCard
        label="Capaian Target"
        value={`${achievementRate.toFixed(1)}%`}
        statusTone={achievementRate >= 75 ? 'success' : 'warning'}
        statusLabel={`${summary.met_count ?? 0} mencapai target`}
      />

      <KpiStatCard
        label="Perlu Pengembangan"
        value={summary.below_target_count ?? 0}
        unit="kompetensi"
        statusTone={criticalCount > 0 ? 'danger' : 'warning'}
        statusLabel={`${criticalCount} prioritas pelatihan`}
      />

      <KpiStatCard
        label="Rata-Rata Level"
        value={`${Number(summary.average_current_level || 0).toFixed(1)} / ${Number(
          summary.average_target_level || 0
        ).toFixed(1)}`}
        hint={`Rata-rata gap ${Number(summary.average_gap || 0).toFixed(1)} level`}
      />
    </section>
  );
}
