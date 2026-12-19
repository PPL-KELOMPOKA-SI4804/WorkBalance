import { useReducedMotion } from 'motion/react';
import { Info } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, XAxis, YAxis } from 'recharts';
import { formatDate } from '@/lib/format';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  formatNumber,
  getScoreBarFill,
  SUB_CHART_CONFIG,
} from './workloadRiskUtils';

export function WorkloadRiskSubIndicators({
  isEmployee,
  filtersMeta,
  loading,
  risksCount,
  subIndicatorBars,
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section className="grid grid-cols-1 gap-6 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-5 shadow-[var(--ds-shadow-raised)] lg:grid-cols-12">
      <div className="flex flex-col gap-4 lg:col-span-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-heading text-[15px] font-semibold tracking-[-0.015em] text-foreground">
              {isEmployee ? 'Sub-Indikator Saya' : 'Rata-rata Sub-Indikator'}
            </h2>
            <p className="text-xs text-muted-foreground tabular-nums">
              {formatDate(filtersMeta.week_start)} s.d. {formatDate(filtersMeta.week_end)}
            </p>
          </div>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <Info className="size-3.5" />
                <span>PP 35/2021</span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="left" className="max-w-xs">
              Non-punitif · bobot 25% per sub-indikator. Jam ≥ 55j/mg atau lembur &gt; 4j/hr / &gt; 18j/mg otomatis memicu Override Risiko Tinggi.
            </TooltipContent>
          </Tooltip>
        </div>

        {loading && risksCount === 0 ? (
          <Skeleton className="h-52 w-full rounded-[6px]" />
        ) : (
          <ChartContainer
            config={SUB_CHART_CONFIG}
            className="h-52 w-full aspect-auto"
          >
            <BarChart
              data={subIndicatorBars}
              margin={{ top: 10, right: 8, left: -16, bottom: 0 }}
            >
              <CartesianGrid vertical={false} stroke="var(--ds-border)" strokeDasharray="3 3" />
              <XAxis
                dataKey="shortLabel"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
              />
              <YAxis domain={[0, 100]} tickLine={false} axisLine={false} tickMargin={8} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ReferenceLine
                y={70}
                stroke="var(--ds-chart-red-bold)"
                strokeDasharray="4 4"
                strokeWidth={1.25}
              />
              <Bar
                dataKey="score"
                radius={[4, 4, 0, 0]}
                maxBarSize={38}
                isAnimationActive={!prefersReducedMotion}
                animationDuration={200}
              >
                {subIndicatorBars.map((entry) => (
                  <Cell key={entry.key} fill={getScoreBarFill(entry.score)} />
                ))}
              </Bar>
            </BarChart>
          </ChartContainer>
        )}
      </div>

      <div className="grid grid-cols-1 content-center gap-x-8 gap-y-5 border-t border-border pt-6 sm:grid-cols-2 lg:col-span-7 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
        {subIndicatorBars.map((bar) => (
          <div key={bar.key} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-foreground">{bar.label}</span>
              <span className="font-semibold text-foreground tabular-nums">
                {formatNumber(bar.score, 1)}
              </span>
            </div>
            <Progress value={Math.min(100, Math.max(0, bar.score))} className="h-1.5" />
            <p className="text-xs text-muted-foreground tabular-nums">{bar.hint}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
