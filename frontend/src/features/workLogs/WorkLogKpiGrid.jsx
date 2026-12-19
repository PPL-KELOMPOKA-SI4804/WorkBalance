import { AlertTriangle, BarChart3, Calendar, Clock } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { KpiStatCard } from '@/components/workbalance';
import { getWeekCardMeta } from './workLogMeta';

export default function WorkLogKpiGrid({ loading, hasLoadedOnce, summary, isEmployee }) {
  if (loading && !hasLoadedOnce) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className="h-32 rounded-[8px]" />
        ))}
      </div>
    );
  }

  const weekHours = Number(summary.current_week_hours || 0);
  const weekCardMeta = getWeekCardMeta(weekHours);
  const realizationRate = Number(summary.overall_realization_rate || 0);
  const overtimeDaysCount = Number(summary.overtime_days_count || 0);

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiStatCard
        label={isEmployee ? 'Total Jam Tercatat' : 'Total Jam Tim'}
        value={Number(summary.total_hours_spent || 0).toFixed(1)}
        unit="jam"
        icon={Clock}
        hint={`${summary.total_logs ?? 0} entri aktivitas`}
      />

      <KpiStatCard
        label="Jam Minggu Ini"
        value={weekHours.toFixed(1)}
        unit="jam"
        icon={Calendar}
        progress={Math.min(100, (weekHours / 40) * 100)}
        statusTone={weekCardMeta.tone}
        statusLabel={weekCardMeta.label}
      />

      <KpiStatCard
        label="Realisasi Tugas"
        value={Number(summary.total_linked_actual_hours || 0).toFixed(1)}
        unit={`/ ${Number(summary.total_estimated_hours || 0).toFixed(1)}j`}
        icon={BarChart3}
        progress={Math.min(100, Math.max(0, realizationRate))}
        statusTone={realizationRate > 100 ? 'warning' : undefined}
        statusLabel={
          realizationRate > 100
            ? `${realizationRate.toFixed(1)}% · Melebihi estimasi`
            : undefined
        }
        hint={realizationRate > 100 ? undefined : `${realizationRate.toFixed(1)}% terealisasi`}
      />

      <KpiStatCard
        label="Hari Di Atas Batas"
        value={overtimeDaysCount}
        unit="hari"
        icon={AlertTriangle}
        statusTone={overtimeDaysCount > 0 ? 'warning' : 'success'}
        statusLabel={
          overtimeDaysCount > 0
            ? 'Melebihi 8j (5hk) / 7j (6hk)'
            : 'Sesuai 8j (5hk) / 7j (6hk)'
        }
      />
    </section>
  );
}
