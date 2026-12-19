import { Skeleton } from '@/components/ui/skeleton';
import { KpiStatCard } from '@/components/workbalance';

export function ParticipationKpiRow({ loading, summary, readOnly }) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className="h-32 rounded-[8px]" />
        ))}
      </div>
    );
  }

  const coverageRate = Number(summary.training_coverage_rate || 0);

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiStatCard
        label="Total Partisipasi"
        value={summary.total ?? 0}
        unit="pendaftaran"
        hint="Seluruh program"
      />

      <KpiStatCard
        label="Sedang Berlangsung"
        value={summary.enrolled ?? 0}
        unit="peserta"
        status="enrolled"
        statusLabel="Terdaftar"
      />

      <KpiStatCard
        label="Lulus Pelatihan"
        value={summary.completed ?? 0}
        unit="lulus"
        status="completed"
        statusLabel="Lulus"
      />

      <KpiStatCard
        label={readOnly ? 'Tingkat Kelulusan' : 'Cakupan Terlatih'}
        value={`${coverageRate.toFixed(1)}%`}
        statusTone={coverageRate >= 75 ? 'success' : 'warning'}
        statusLabel={
          readOnly
            ? `${summary.completed ?? 0} program lulus`
            : `${summary.trained_employees_count ?? 0} pegawai terlatih`
        }
      />
    </section>
  );
}
