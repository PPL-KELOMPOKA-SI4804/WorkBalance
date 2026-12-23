import { Info } from 'lucide-react';
import { formatMonth, formatScore, formatWeek } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  DecentWorkDonutChart,
  StatusBadge,
  WorkloadRiskDonutChart,
} from '@/components/workbalance';

export default function ManagerInsightsSidebar({
  kpi,
  periodMonth,
  periodWeek,
  dimensions,
  workloadBreakdown,
  surveySummary,
  activeDonutMetric = 'decent-work',
  onDonutMetricChange,
  onOpenMetricProvenance,
}) {
  const isWorkload = activeDonutMetric === 'workload-risk';
  const overriddenCount = kpi.overridden_employees_count ?? 0;
  const subIndicators = workloadBreakdown?.sub_indicators || [];

  return (
    <div className="flex flex-col gap-6 xl:col-span-4">
      {/* Donut Switcher Card: Decent Work Score & Workload Risk */}
      <div className="flex flex-col gap-4 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-5 shadow-[var(--ds-shadow-raised)]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            {isWorkload ? 'Workload Risk Tim' : 'Decent Work Score'}
          </h3>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {isWorkload ? formatWeek(periodWeek) : formatMonth(periodMonth)}
          </span>
        </div>

        <Tabs
          value={activeDonutMetric}
          onValueChange={(value) => onDonutMetricChange?.(value)}
        >
          <TabsList className="grid h-8 w-full grid-cols-2">
            <TabsTrigger value="decent-work" className="px-2 text-xs">
              Decent Work
            </TabsTrigger>
            <TabsTrigger value="workload-risk" className="px-2 text-xs">
              Workload Risk
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {isWorkload ? (
          <WorkloadRiskDonutChart
            score={kpi.avg_workload_risk_score}
            category={kpi.workload_risk_category || 'low'}
            isOverridden={overriddenCount > 0}
          />
        ) : (
          <DecentWorkDonutChart
            score={kpi.decent_work_score}
            category={kpi.decent_work_category}
          />
        )}

        {isWorkload && (
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-3 divide-x divide-border rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] py-2 text-center">
              <div className="px-2">
                <p className="text-[11px] text-muted-foreground">Tinggi</p>
                <p className="text-sm font-bold text-danger tabular-nums">
                  {kpi.high_risk_employees_count ?? 0}
                </p>
              </div>
              <div className="px-2">
                <p className="text-[11px] text-muted-foreground">Sedang</p>
                <p className="text-sm font-bold text-warning tabular-nums">
                  {kpi.medium_risk_employees_count ?? 0}
                </p>
              </div>
              <div className="px-2">
                <p className="text-[11px] text-muted-foreground">Rendah</p>
                <p className="text-sm font-bold text-success tabular-nums">
                  {kpi.low_risk_employees_count ?? 0}
                </p>
              </div>
            </div>
            {overriddenCount > 0 && (
              <div className="flex items-center justify-between gap-2 rounded-[6px] border border-danger-border bg-[var(--ds-background-danger-subtler)] px-2.5 py-1.5 text-[11px] text-[var(--ds-text-danger-bolder)]">
                <span>Override PP 35/2021 aktif</span>
                <StatusBadge status="override" appearance="bold" label={`${overriddenCount} pegawai`} />
              </div>
            )}
          </div>
        )}

        <Separator />

        <div className="flex flex-col gap-3.5">
          {isWorkload
            ? subIndicators.map((sub) => (
                <div key={sub.key} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate font-medium text-foreground">
                        {sub.label}
                      </span>
                      {(sub.inputs_summary || sub.formula) && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              aria-label={`Info ${sub.label}`}
                              className="text-muted-foreground hover:text-foreground"
                            >
                              <Info className="size-3.5" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent side="left" className="max-w-xs">
                            <p className="font-medium">{sub.inputs_summary}</p>
                            {sub.formula && (
                              <p className="mt-1 opacity-85">{sub.formula}</p>
                            )}
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                    <span className="font-semibold text-foreground tabular-nums">
                      {formatScore(sub.avg_score || 0, '0.0', 1)}
                    </span>
                  </div>
                  <Progress
                    value={Math.min(100, Math.max(0, Number(sub.avg_score || 0)))}
                    className="h-1.5"
                  />
                </div>
              ))
            : dimensions.map((dim) => (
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

        {onOpenMetricProvenance && (
          <>
            <Separator />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 w-full justify-center gap-1.5 text-xs text-[var(--ds-link)] hover:bg-[var(--ds-background-selected)] hover:text-[var(--ds-link)]"
              onClick={() => onOpenMetricProvenance(activeDonutMetric)}
            >
              <Info className="size-3.5" aria-hidden="true" />
              Lihat asal &amp; rumus skor
            </Button>
          </>
        )}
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
