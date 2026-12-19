import { Building2, UserCheck, Users } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { KpiStatCard } from '@/components/workbalance';

export default function DepartmentKpiGrid({ loading, hasLoaded, stats }) {
  if (loading && !hasLoaded) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className="h-32 rounded-[8px]" />
        ))}
      </div>
    );
  }

  const allManaged = stats.totalDepartments > 0 && stats.withoutManager === 0;

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiStatCard
        label="Total Departemen"
        value={stats.totalDepartments}
        unit="unit"
        icon={Building2}
        hint="Unit organisasi"
      />

      <KpiStatCard
        label="Dengan Manajer"
        value={stats.withManager}
        unit={`/ ${stats.totalDepartments}`}
        icon={UserCheck}
        status={allManaged ? 'active' : 'pending'}
        statusLabel={allManaged ? 'Terisi penuh' : `${stats.withoutManager} belum ada`}
      />

      <KpiStatCard
        label="Pegawai Terkelompok"
        value={stats.totalEmployees}
        unit="pegawai"
        icon={Users}
        hint="Seluruh departemen"
      />

      <KpiStatCard
        label="Rata-rata / Unit"
        value={stats.avgEmployees}
        unit="pegawai"
        icon={Building2}
        hint="Rasio per departemen"
      />
    </section>
  );
}
