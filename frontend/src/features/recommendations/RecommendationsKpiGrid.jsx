import { AlertTriangle, CheckCircle2, ListChecks, Sparkles } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { KpiStatCard } from '@/components/workbalance';

export default function RecommendationsKpiGrid({ loading, recSummary, actSummary }) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <Skeleton key={item} className="h-32 rounded-[8px]" />
        ))}
      </div>
    );
  }

  const priorityTotal = (recSummary.critical_count ?? 0) + (recSummary.high_count ?? 0);
  const activeActionsTotal = (actSummary.planned_count ?? 0) + (actSummary.in_progress_count ?? 0);
  const completionRate = Number(actSummary.completion_rate ?? 0);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiStatCard
        label="Rekomendasi Terbuka"
        value={recSummary.pending_count ?? 0}
        unit={`dari ${recSummary.total ?? 0}`}
        icon={Sparkles}
        status={(recSummary.pending_count ?? 0) > 0 ? 'warning' : 'good'}
        statusLabel={(recSummary.pending_count ?? 0) > 0 ? 'Perlu Ditinjau' : 'Teradopsi'}
      />
      <KpiStatCard
        label="Prioritas Kritis & Tinggi"
        value={priorityTotal}
        unit="rekomendasi"
        icon={AlertTriangle}
        status={priorityTotal > 0 ? 'danger' : 'good'}
        statusLabel={
          (recSummary.critical_count ?? 0) > 0
            ? `${recSummary.critical_count} Kritis`
            : 'Terkendali'
        }
      />
      <KpiStatCard
        label="Tindak Lanjut Aktif"
        value={activeActionsTotal}
        unit={`${actSummary.overdue_count ?? 0} terlambat`}
        icon={ListChecks}
        status={(actSummary.overdue_count ?? 0) > 0 ? 'warning' : 'info'}
        statusLabel={(actSummary.overdue_count ?? 0) > 0 ? 'Perlu Pantau' : 'Berjalan'}
      />
      <KpiStatCard
        label="Tingkat Penyelesaian"
        value={`${completionRate.toFixed(1)}%`}
        unit={`${actSummary.completed_count ?? 0} selesai`}
        icon={CheckCircle2}
        status={completionRate >= 75 ? 'good' : 'needs_attention'}
      />
    </div>
  );
}
