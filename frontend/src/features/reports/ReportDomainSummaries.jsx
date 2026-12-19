import { ShieldCheck, Target } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { clampPercent } from './reportUtils';

export function ReportDomainSummaries({ safetySummary, competencySummary }) {
  if (!safetySummary && !competencySummary) {
    return null;
  }

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {safetySummary && (
        <div className="flex flex-col gap-4 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-5 shadow-[var(--ds-shadow-raised)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-[var(--ds-icon-brand)]" />
              <h3 className="font-heading text-sm font-semibold text-foreground">
                Ringkasan Keselamatan Kerja (K3)
              </h3>
            </div>
            <span className="text-sm font-bold text-foreground tabular-nums">
              {Number(safetySummary.safety_score ?? 100).toFixed(1)} / 100
            </span>
          </div>

          <Progress value={clampPercent(safetySummary.safety_score ?? 100)} className="h-2" />

          <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div>
              <dt className="text-muted-foreground">Total Insiden</dt>
              <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                {safetySummary.total ?? 0}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Insiden Berat</dt>
              <dd className="mt-0.5 font-semibold text-danger tabular-nums">
                {safetySummary.severe_count ?? 0}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Investigasi</dt>
              <dd className="mt-0.5 font-semibold text-warning tabular-nums">
                {safetySummary.investigating ?? 0}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Tingkat Selesai</dt>
              <dd className="mt-0.5 font-semibold text-success tabular-nums">
                {Number(safetySummary.resolution_rate ?? 100).toFixed(1)}%
              </dd>
            </div>
          </dl>
        </div>
      )}

      {competencySummary && (
        <div className="flex flex-col gap-4 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-5 shadow-[var(--ds-shadow-raised)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="size-4 text-[var(--ds-icon-brand)]" />
              <h3 className="font-heading text-sm font-semibold text-foreground">
                Ringkasan Kompetensi &amp; Pelatihan
              </h3>
            </div>
            <span className="text-sm font-bold text-foreground tabular-nums">
              {Number(competencySummary.target_achievement_rate ?? 0).toFixed(1)}%
            </span>
          </div>

          <Progress
            value={clampPercent(competencySummary.target_achievement_rate ?? 0)}
            className="h-2"
          />

          <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div>
              <dt className="text-muted-foreground">Total Penilaian</dt>
              <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                {competencySummary.total_assessments ?? 0}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Capai Target</dt>
              <dd className="mt-0.5 font-semibold text-success tabular-nums">
                {competencySummary.met_count ?? 0}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Perlu Pelatihan</dt>
              <dd className="mt-0.5 font-semibold text-warning tabular-nums">
                {competencySummary.below_target_count ?? 0}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Cakupan Terlatih</dt>
              <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                {Number(competencySummary.training_coverage_rate ?? 0).toFixed(1)}%
              </dd>
            </div>
          </dl>
        </div>
      )}
    </section>
  );
}
