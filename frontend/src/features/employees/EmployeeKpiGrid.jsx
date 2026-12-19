import { Briefcase, UserCheck, UserMinus, Users } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { KpiStatCard } from '@/components/workbalance';

export default function EmployeeKpiGrid({ loading, hasLoaded, summary }) {
  if (loading && !hasLoaded) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className="h-32 rounded-[8px]" />
        ))}
      </div>
    );
  }

  const activePercent =
    summary.total > 0 ? Math.round((Number(summary.active || 0) / summary.total) * 100) : 0;

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiStatCard
        label="Total Pegawai"
        value={summary.total}
        unit="pegawai"
        icon={Users}
        hint="Seluruh unit"
      />

      <KpiStatCard
        label="Pegawai Aktif"
        value={summary.active}
        unit="pegawai"
        icon={UserCheck}
        status="active"
        statusLabel={`${activePercent}% dari total`}
      />

      <KpiStatCard
        label="Pegawai Nonaktif"
        value={summary.inactive}
        unit="pegawai"
        icon={UserMinus}
        status={Number(summary.inactive || 0) > 0 ? 'inactive' : 'active'}
        statusLabel={Number(summary.inactive || 0) > 0 ? 'Akses nonaktif' : 'Semua aktif'}
      />

      <KpiStatCard
        label="Jenis Kepegawaian"
        value={summary.employment_types_count}
        unit="kategori"
        icon={Briefcase}
        hint="Standar jam kerja"
      />
    </section>
  );
}
