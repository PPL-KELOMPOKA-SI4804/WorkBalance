import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { formatScore } from '@/lib/format';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import {
  IssueKeyChip,
  PerformanceLineChart,
  StatusBadge,
  TruncatedText,
} from '@/components/workbalance';
import { DEPT_CHART_CONFIG } from './dashboardUtils';

export default function DepartmentComparisonPanel({
  deptView,
  deptChartData,
  departmentComparison,
  prefersReducedMotion,
}) {
  if (deptView === 'chart') {
    if (deptChartData.length === 0) {
      return (
        <p className="py-16 text-center text-xs text-muted-foreground">
          Belum ada data departemen pada filter ini.
        </p>
      );
    }

    if (deptChartData.length >= 2) {
      return (
        <PerformanceLineChart
          data={deptChartData}
          xKey="code"
          heightClass="h-60"
        />
      );
    }

    return (
      <ChartContainer
        config={DEPT_CHART_CONFIG}
        className="h-60 w-full aspect-auto"
      >
        <BarChart
          data={deptChartData}
          margin={{ top: 10, right: 12, left: -14, bottom: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--ds-border)" strokeDasharray="3 3" />
          <XAxis
            dataKey="code"
            tickLine={false}
            axisLine={false}
            tickMargin={10}
          />
          <YAxis
            domain={[0, 100]}
            tickLine={false}
            axisLine={false}
            tickMargin={8}
          />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Bar
            dataKey="decent_work_score"
            fill="var(--color-decent_work_score)"
            radius={[4, 4, 0, 0]}
            maxBarSize={40}
            isAnimationActive={!prefersReducedMotion}
            animationDuration={200}
          />
          <Bar
            dataKey="avg_workload_risk_score"
            fill="var(--color-avg_workload_risk_score)"
            radius={[4, 4, 0, 0]}
            maxBarSize={40}
            isAnimationActive={!prefersReducedMotion}
            animationDuration={200}
          />
        </BarChart>
      </ChartContainer>
    );
  }

  if (departmentComparison.length === 0) {
    return (
      <p className="py-16 text-center text-xs text-muted-foreground">
        Belum ada data departemen pada filter ini.
      </p>
    );
  }

  return (
    <div className="max-h-60 divide-y divide-border overflow-y-auto rounded-[6px] border border-border">
      {departmentComparison.map((dept) => (
        <div
          key={dept.department_id}
          className="flex flex-col gap-1 px-4 py-3 transition-colors hover:bg-hover-surface"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <IssueKeyChip code={dept.code} size="sm" />
              <TruncatedText
                text={dept.name}
                className="text-sm font-medium text-foreground"
              />
            </div>
            <StatusBadge
              status={dept.status_category}
              label={`Skor ${formatScore(dept.decent_work_score || 0, '0.0', 1)}`}
            />
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">
            {dept.active_employees_count} pegawai · Risiko{' '}
            {formatScore(dept.avg_workload_risk_score || 0, '0.0', 1)} ·{' '}
            {dept.open_issues_count + dept.in_progress_issues_count} isu aktif
          </p>
        </div>
      ))}
    </div>
  );
}
