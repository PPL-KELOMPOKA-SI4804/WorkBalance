import { AlertTriangle, CheckCircle2, ClipboardCheck, Clock } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { KpiStatCard } from '@/components/workbalance';

export default function TaskAssignmentKpiGrid({ loading, hasLoadedOnce, summary, readOnly }) {
  if (loading && !hasLoadedOnce) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className="h-32 rounded-[8px]" />
        ))}
      </div>
    );
  }

  const overloadedCount = Number(summary.overloaded_employees_count || 0);
  const deadlinePressureCount = Number(summary.deadline_pressure_count || 0);

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiStatCard
        label="Penugasan Aktif"
        value={summary.active ?? 0}
        unit="tugas"
        icon={ClipboardCheck}
        hint={`Dari ${summary.total ?? 0} total penugasan`}
      />

      <KpiStatCard
        label="Jam Ditugaskan"
        value={Number(summary.total_active_assigned_hours || 0).toFixed(1)}
        unit="jam"
        icon={Clock}
        statusTone={!readOnly && overloadedCount > 0 ? 'warning' : undefined}
        statusLabel={
          !readOnly && overloadedCount > 0 ? `${overloadedCount} pegawai > 40 jam` : undefined
        }
        hint={!readOnly && overloadedCount > 0 ? undefined : 'Beban penugasan aktif'}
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
        label="Penugasan Selesai"
        value={summary.completed ?? 0}
        unit="tugas"
        icon={CheckCircle2}
        status="completed"
        statusLabel="Selesai"
      />
    </section>
  );
}
