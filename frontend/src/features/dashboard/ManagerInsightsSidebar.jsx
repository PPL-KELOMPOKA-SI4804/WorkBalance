import { Info } from 'lucide-react';
import { formatMonth, formatScore } from '@/lib/format';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { DecentWorkDonutChart } from '@/components/workbalance';

export default function ManagerInsightsSidebar({
  kpi,
  periodMonth,
  dimensions,
  surveySummary,
}) {
  return (
    <div className="flex flex-col gap-6 xl:col-span-4">
      {/* Decent Work Donut + 6 Dimensions Card */}
      <div className="flex flex-col gap-5 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-5 shadow-[var(--ds-shadow-raised)]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            Decent Work Score
          </h3>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {formatMonth(periodMonth)}
          </span>
        </div>

        <DecentWorkDonutChart
          score={kpi.decent_work_score}
          category={kpi.decent_work_category}
        />

        <Separator />

        <div className="flex flex-col gap-3.5">
          {dimensions.map((dim) => (
            <div key={dim.key} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate font-medium text-foreground">
                    {dim.label}
                  </span>
                  {dim.description && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          aria-label={`Info ${dim.label}`}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <Info className="size-3.5" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="left" className="max-w-xs">
                        {dim.description}
                      </TooltipContent>
                    </Tooltip>
                  )}
                </div>
                <span className="font-semibold text-foreground tabular-nums">
                  {formatScore(dim.score || 0, '0.0', 1)}
                </span>
              </div>
              <Progress
                value={Math.min(100, Math.max(0, Number(dim.score || 0)))}
                className="h-1.5"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Aggregated Survey Card (Strict NFR-02 Privacy: AVG & COUNT only) */}
      <div className="flex flex-col gap-4 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-5 shadow-[var(--ds-shadow-raised)]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            Survei Agregat
          </h3>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <Info className="size-3.5" />
                <span>NFR-02</span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="left" className="max-w-xs">
              Privasi NFR-02: Hanya agregat departemen (AVG &amp; COUNT), tanpa data individu.
            </TooltipContent>
          </Tooltip>
        </div>

        <div className="grid grid-cols-3 divide-x divide-border text-center">
          <div className="px-2">
            <p className="text-xs text-muted-foreground">Skor WLB</p>
            <p className="mt-1 text-lg font-bold text-foreground tabular-nums">
              {surveySummary.avg_wlb_score != null
                ? `${surveySummary.avg_wlb_score}/5`
                : '-'}
            </p>
          </div>
          <div className="px-2">
            <p className="text-xs text-muted-foreground">Beban</p>
            <p className="mt-1 text-lg font-bold text-foreground tabular-nums">
              {surveySummary.avg_workload_perception_score != null
                ? `${surveySummary.avg_workload_perception_score}/5`
                : '-'}
            </p>
          </div>
          <div className="px-2">
            <p className="text-xs text-muted-foreground">Partisipasi</p>
            <p className="mt-1 text-lg font-bold text-success tabular-nums">
              {formatScore(surveySummary.participation_rate || 0, '0', 0)}%
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
