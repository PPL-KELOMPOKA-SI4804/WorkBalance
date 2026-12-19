import { Skeleton } from '@/components/ui/skeleton';
import { KpiStatCard } from '@/components/workbalance';
import { getDimensionBadgeMeta } from './surveyMeta';

export function SurveyKpiRow({ loading, isEmployee, summary }) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <Skeleton key={n} className="h-32 rounded-[8px]" />
        ))}
      </div>
    );
  }

  if (isEmployee) {
    const pendingCount = Number(summary.my_pending_count || 0);
    const hasMyAvgWlb = summary.my_avg_wlb !== null && summary.my_avg_wlb !== undefined;

    return (
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiStatCard
          label="Survei Dibuka"
          value={summary.active_surveys_count ?? 0}
          unit="periode"
          hint={`Dari ${summary.total_surveys ?? 0} periode`}
        />

        <KpiStatCard
          label="Sudah Diisi"
          value={summary.my_submitted_count ?? 0}
          unit="survei"
          status="completed"
          statusLabel="Partisipasi tercatat"
        />

        <KpiStatCard
          label="Menunggu Pengisian"
          value={summary.my_pending_count ?? 0}
          unit="survei"
          statusTone={pendingCount > 0 ? 'warning' : 'success'}
          statusLabel={pendingCount > 0 ? 'Perlu dilengkapi' : 'Semua terisi'}
        />

        <KpiStatCard
          label="Rata-rata WLB Saya"
          value={hasMyAvgWlb ? Number(summary.my_avg_wlb).toFixed(1) : '-'}
          unit={hasMyAvgWlb ? '/ 5' : undefined}
          hint="Skala Likert 1-5 pribadi"
        />
      </section>
    );
  }

  const overallWlbMeta = getDimensionBadgeMeta(summary.overall_wlb_dimension_score);
  const overallParticipation = Number(summary.overall_participation_rate || 0);
  const hasOverallWlb =
    summary.overall_avg_wlb !== null && summary.overall_avg_wlb !== undefined;
  const hasOverallWorkload =
    summary.overall_avg_workload_perception !== null &&
    summary.overall_avg_workload_perception !== undefined;

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiStatCard
        label="Total Periode"
        value={summary.total_surveys ?? 0}
        unit="periode"
        hint={`${summary.active_surveys_count ?? 0} periode dibuka`}
      />

      <KpiStatCard
        label="Rata-rata WLB"
        value={hasOverallWlb ? Number(summary.overall_avg_wlb).toFixed(2) : '-'}
        unit={hasOverallWlb ? '/ 5' : undefined}
        status={overallWlbMeta.status}
        statusTone={overallWlbMeta.tone}
        statusLabel={`Dimensi WLB ${summary.overall_wlb_dimension_score ?? 0}/100`}
      />

      <KpiStatCard
        label="Persepsi Beban"
        value={
          hasOverallWorkload
            ? Number(summary.overall_avg_workload_perception).toFixed(2)
            : '-'
        }
        unit={hasOverallWorkload ? '/ 5' : undefined}
        hint="Agregat seluruh tim"
      />

      <KpiStatCard
        label="Tingkat Partisipasi"
        value={`${overallParticipation.toFixed(1)}%`}
        statusTone={overallParticipation >= 75 ? 'success' : 'warning'}
        statusLabel={`${summary.total_responses ?? 0} respons agregat`}
      />
    </section>
  );
}
