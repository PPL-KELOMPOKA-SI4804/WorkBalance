import { Briefcase, Layers, UserCheck, Users } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { KpiStatCard } from '@/components/workbalance';

export default function PositionKpiGrid({ loading, hasLoaded, stats }) {
  if (loading && !hasLoaded) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className="h-32 rounded-[8px]" />
        ))}
      </div>
    );
  }

  const allUsed = stats.totalPositions > 0 && stats.unusedPositions === 0;

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiStatCard
        label="Total Jabatan"
        value={stats.totalPositions}
        unit="jabatan"
        icon={Briefcase}
        hint="Katalog struktur posisi"
      />

      <KpiStatCard
        label="Jabatan Terisi"
        value={stats.usedPositions}
        unit={`/ ${stats.totalPositions}`}
        icon={UserCheck}
        status={allUsed ? 'active' : 'pending'}
        statusLabel={allUsed ? 'Terisi penuh' : `${stats.unusedPositions} belum terisi`}
      />

      <KpiStatCard
        label="Pegawai Terpetakan"
        value={stats.totalEmployees}
        unit="pegawai"
        icon={Users}
        hint="Seluruh jabatan"
      />

      <KpiStatCard
        label="Variasi Level"
        value={stats.uniqueLevelsCount}
        unit="level"
        icon={Layers}
        hint="Jenjang organisasi"
      />
    </section>
  );
}
