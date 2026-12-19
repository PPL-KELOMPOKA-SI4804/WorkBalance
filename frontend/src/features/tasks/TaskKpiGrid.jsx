import { AlertTriangle, CheckCircle2, ClipboardList, Clock } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { KpiStatCard } from '@/components/workbalance';

export default function TaskKpiGrid({ loading, hasLoadedOnce, summary }) {
  if (loading && !hasLoadedOnce) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className="h-32 rounded-[8px]" />
        ))}
      </div>
    );
  }

  const deadlinePressureCount = Number(summary.deadline_pressure_count || 0);

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiStatCard
        label="Tugas Aktif"
        value={summary.active ?? 0}
        unit="tugas"
        icon={ClipboardList}
        hint={`Dari ${summary.total ?? 0} total tugas`}
      />

      <KpiStatCard
        label="Estimasi Jam Aktif"
        value={Number(summary.total_active_estimated_hours || 0).toFixed(1)}
        unit="jam"
        icon={Clock}
        hint="Beban kerja terencana"
      />

      <KpiStatCard
        label="Tekanan Tenggat"
        value={deadlinePressureCount}
        unit="tugas"
        icon={AlertTriangle}
        statusTone={deadlinePressureCount > 0 ? 'warning' : 'success'}
        statusLabel={deadlinePressureCount > 0 ? '≤ 7 hari / lewat' : 'Tenggat terkendali'}
      />

      <KpiStatCard
        label="Tugas Selesai"
        value={summary.completed ?? 0}
        unit="tugas"
        icon={CheckCircle2}
        status="completed"
        statusLabel="Selesai"
      />
    </section>
  );
}
