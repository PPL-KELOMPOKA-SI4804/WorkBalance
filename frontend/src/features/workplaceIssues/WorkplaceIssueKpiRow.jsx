import { Skeleton } from '@/components/ui/skeleton';
import { KpiStatCard } from '@/components/workbalance';

export function WorkplaceIssueKpiRow({ loading, isEmployee, summary }) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className="h-32 rounded-[8px]" />
        ))}
      </div>
    );
  }

  const resolutionRate = Number(summary.resolution_rate || 0);

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiStatCard
        label={isEmployee ? 'Laporan Saya' : 'Laporan Masuk'}
        value={summary.total ?? 0}
        unit="laporan"
        hint={isEmployee ? 'Aspirasi & kendala pribadi' : 'Seluruh departemen'}
      />

      <KpiStatCard
        label="Menunggu Penanganan"
        value={summary.open ?? 0}
        unit="laporan"
        status="open"
        statusLabel="Perlu peninjauan"
      />

      <KpiStatCard
        label="Sedang Ditangani"
        value={summary.in_progress ?? 0}
        unit="laporan"
        status="in_progress"
        statusLabel="Dalam tindak lanjut"
      />

      <KpiStatCard
        label="Selesai Ditangani"
        value={summary.resolved ?? 0}
        unit="selesai"
        status="resolved"
        statusLabel={`Resolusi ${resolutionRate.toFixed(1)}%`}
      />
    </section>
  );
}
