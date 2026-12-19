import { Calendar, Clock, GraduationCap, Users } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { KpiStatCard } from '@/components/workbalance';

export function TrainingKpiRow({ loading, hasLoaded, summary, categoriesCount }) {
  if (loading && !hasLoaded) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className="h-32 rounded-[8px]" />
        ))}
      </div>
    );
  }

  const activeScheduleCount = Number(summary.ongoing || 0) + Number(summary.upcoming || 0);

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiStatCard
        label="Total Program"
        value={summary.total}
        unit="program"
        icon={GraduationCap}
        hint={`${categoriesCount} kategori`}
      />

      <KpiStatCard
        label="Jadwal Aktif"
        value={activeScheduleCount}
        unit="program"
        icon={Calendar}
        status={Number(summary.ongoing || 0) > 0 ? 'active' : 'planned'}
        statusLabel={`${summary.ongoing} berjalan · ${summary.upcoming} mendatang`}
      />

      <KpiStatCard
        label="Durasi Kurikulum"
        value={Number(summary.total_duration_hours || 0).toFixed(1)}
        unit="jam"
        icon={Clock}
        hint="Total jam pelatihan"
      />

      <KpiStatCard
        label="Partisipasi Peserta"
        value={summary.total_participations}
        unit="peserta"
        icon={Users}
        hint="Total keikutsertaan"
      />
    </section>
  );
}
