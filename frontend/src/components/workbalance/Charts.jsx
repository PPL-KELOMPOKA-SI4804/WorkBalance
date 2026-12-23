import { useReducedMotion } from 'motion/react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts';
import { cn } from '@/lib/utils';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { AnimatedNumber } from './AnimatedNumber';

const DECENT_WORK_META = {
  good: {
    label: 'Baik',
    color: 'var(--ds-chart-green-bold)',
    textClass: 'text-success',
  },
  needs_attention: {
    label: 'Perlu Perhatian',
    color: 'var(--ds-chart-orange-bold)',
    textClass: 'text-warning',
  },
  action_priority: {
    label: 'Prioritas Tindakan',
    color: 'var(--ds-chart-red-bold)',
    textClass: 'text-danger',
  },
};

export function DecentWorkDonutChart({
  score = 0,
  category = 'needs_attention',
  className,
}) {
  const prefersReducedMotion = useReducedMotion();
  const clamped = Math.min(100, Math.max(0, Number(score || 0)));
  const meta = DECENT_WORK_META[category] || DECENT_WORK_META.needs_attention;

  const chartData = [
    { name: 'Skor Tercapai', value: Number(clamped.toFixed(1)), fill: meta.color },
    {
      name: 'Sisa Target',
      value: Number((100 - clamped).toFixed(1)),
      fill: 'var(--ds-background-neutral)',
    },
  ];

  const chartConfig = {
    score: { label: 'Decent Work Score', color: meta.color },
  };

  return (
    <div
      data-slot="decent-work-donut"
      className={cn('relative mx-auto flex size-52 items-center justify-center', className)}
    >
      <ChartContainer config={chartConfig} className="size-52 aspect-square">
        <PieChart>
          <ChartTooltip
            cursor={false}
            content={<ChartTooltipContent hideLabel />}
          />
          <Pie
            data={chartData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius="68%"
            outerRadius="92%"
            startAngle={90}
            endAngle={-270}
            paddingAngle={2}
            cornerRadius={4}
            stroke="none"
            isAnimationActive={!prefersReducedMotion}
            animationDuration={220}
            animationEasing="ease-out"
          >
            {chartData.map((entry) => (
              <Cell key={entry.name} fill={entry.fill} />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <AnimatedNumber
          value={clamped}
          decimals={1}
          className="text-[32px] leading-none font-bold tracking-[-0.03em] text-foreground tabular-nums"
        />
        <span className={cn('mt-1.5 text-xs font-semibold', meta.textClass)}>
          {meta.label}
        </span>
      </div>
    </div>
  );
}

const WORKLOAD_RISK_META = {
  low: {
    label: 'Risiko Rendah',
    color: 'var(--ds-chart-green-bold)',
    textClass: 'text-success',
  },
  medium: {
    label: 'Risiko Sedang',
    color: 'var(--ds-chart-orange-bold)',
    textClass: 'text-warning',
  },
  high: {
    label: 'Risiko Tinggi',
    color: 'var(--ds-chart-red-bold)',
    textClass: 'text-danger',
  },
};

export function WorkloadRiskDonutChart({
  score = 0,
  category = 'low',
  isOverridden = false,
  className,
}) {
  const prefersReducedMotion = useReducedMotion();
  const clamped = Math.min(100, Math.max(0, Number(score || 0)));
  const meta = WORKLOAD_RISK_META[category] || WORKLOAD_RISK_META.low;

  const chartData = [
    { name: 'Skor Risiko', value: Number(clamped.toFixed(1)), fill: meta.color },
    {
      name: 'Ruang Aman',
      value: Number((100 - clamped).toFixed(1)),
      fill: 'var(--ds-background-neutral)',
    },
  ];

  const chartConfig = {
    score: { label: 'Workload Risk', color: meta.color },
  };

  return (
    <div
      data-slot="workload-risk-donut"
      className={cn('relative mx-auto flex size-52 items-center justify-center', className)}
    >
      <ChartContainer config={chartConfig} className="size-52 aspect-square">
        <PieChart>
          <ChartTooltip
            cursor={false}
            content={<ChartTooltipContent hideLabel />}
          />
          <Pie
            data={chartData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius="68%"
            outerRadius="92%"
            startAngle={90}
            endAngle={-270}
            paddingAngle={2}
            cornerRadius={4}
            stroke="none"
            isAnimationActive={!prefersReducedMotion}
            animationDuration={220}
            animationEasing="ease-out"
          >
            {chartData.map((entry) => (
              <Cell key={entry.name} fill={entry.fill} />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <AnimatedNumber
          value={clamped}
          decimals={1}
          className="text-[32px] leading-none font-bold tracking-[-0.03em] text-foreground tabular-nums"
        />
        <span className={cn('mt-1.5 text-xs font-semibold', meta.textClass)}>
          {meta.label}
        </span>
        {isOverridden && (
          <span className="mt-0.5 text-[11px] font-medium text-danger">
            Override PP 35
          </span>
        )}
      </div>
    </div>
  );
}

export function WorkHoursBarChart({
  data = [],
  xKey = 'label',
  normalKey = 'normal_hours',
  overtimeKey = 'overtime_hours',
  dailyLimit = 8,
  heightClass = 'h-64',
  className,
}) {
  const prefersReducedMotion = useReducedMotion();
  const chartConfig = {
    [normalKey]: { label: 'Jam Normal', color: 'var(--ds-chart-brand)' },
    [overtimeKey]: { label: 'Jam Lembur', color: 'var(--ds-chart-orange-bold)' },
  };

  return (
    <ChartContainer
      config={chartConfig}
      className={cn('w-full aspect-auto', heightClass, className)}
    >
      <BarChart data={data} margin={{ top: 12, right: 12, left: -12, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--ds-border)" strokeDasharray="3 3" />
        <XAxis
          dataKey={xKey}
          tickLine={false}
          axisLine={false}
          tickMargin={10}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          unit="j"
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        {typeof dailyLimit === 'number' && dailyLimit > 0 && (
          <ReferenceLine
            y={dailyLimit}
            stroke="var(--ds-chart-red-bold)"
            strokeDasharray="4 4"
            strokeWidth={1.5}
          />
        )}
        <Bar
          dataKey={normalKey}
          stackId="hours"
          fill={`var(--color-${normalKey})`}
          radius={[0, 0, 0, 0]}
          maxBarSize={28}
          isAnimationActive={!prefersReducedMotion}
          animationDuration={200}
          animationEasing="ease-out"
        />
        <Bar
          dataKey={overtimeKey}
          stackId="hours"
          fill={`var(--color-${overtimeKey})`}
          radius={[4, 4, 0, 0]}
          maxBarSize={28}
          isAnimationActive={!prefersReducedMotion}
          animationDuration={200}
          animationEasing="ease-out"
        />
      </BarChart>
    </ChartContainer>
  );
}

export function WorkloadTrendAreaChart({
  data = [],
  xKey = 'period',
  series = [
    { key: 'risk_score', label: 'Workload Risk', color: 'var(--ds-chart-brand)' },
  ],
  referenceY,
  heightClass = 'h-64',
  className,
}) {
  const chartConfig = series.reduce((acc, item) => {
    acc[item.key] = { label: item.label, color: item.color };
    return acc;
  }, {});

  return (
    <ChartContainer
      config={chartConfig}
      className={cn('w-full aspect-auto', heightClass, className)}
    >
      <AreaChart data={data} margin={{ top: 12, right: 12, left: -12, bottom: 0 }}>
        <defs>
          {series.map((item) => (
            <linearGradient
              key={item.key}
              id={`wb-grad-${item.key}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="5%" stopColor={item.color} stopOpacity={0.18} />
              <stop offset="95%" stopColor={item.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} stroke="var(--ds-border)" strokeDasharray="3 3" />
        <XAxis
          dataKey={xKey}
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
        {typeof referenceY === 'number' && (
          <ReferenceLine
            y={referenceY}
            stroke="var(--ds-chart-red-bold)"
            strokeDasharray="4 4"
            strokeWidth={1.5}
          />
        )}
        {series.map((item) => (
          <Area
            key={item.key}
            type="monotone"
            dataKey={item.key}
            stroke={item.color}
            strokeWidth={2}
            fill={`url(#wb-grad-${item.key})`}
            dot={false}
            activeDot={{
              r: 4.5,
              strokeWidth: 2,
              stroke: 'var(--ds-surface-raised)',
              fill: item.color,
            }}
            isAnimationActive={false}
          />
        ))}
      </AreaChart>
    </ChartContainer>
  );
}

/**
 * Team Performance smooth multi-series curve chart calibrated to ADS chart series tokens.
 */
export function PerformanceLineChart({
  data = [],
  xKey = 'code',
  series = [
    {
      key: 'decent_work_score',
      label: 'Decent Work',
      color: 'var(--ds-chart-green-bold)',
    },
    {
      key: 'avg_workload_risk_score',
      label: 'Workload Risk',
      color: 'var(--ds-chart-orange-bold)',
    },
  ],
  yDomain = [0, 100],
  heightClass = 'h-60',
  className,
}) {
  const chartConfig = series.reduce((acc, item) => {
    acc[item.key] = { label: item.label, color: item.color };
    return acc;
  }, {});

  return (
    <ChartContainer
      config={chartConfig}
      className={cn('w-full aspect-auto', heightClass, className)}
    >
      <AreaChart data={data} margin={{ top: 10, right: 12, left: -14, bottom: 0 }}>
        <defs>
          {series.map((item) => (
            <linearGradient
              key={item.key}
              id={`wb-perf-${item.key}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor={item.color} stopOpacity={0.14} />
              <stop offset="100%" stopColor={item.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} stroke="var(--ds-border)" strokeDasharray="3 3" />
        <XAxis
          dataKey={xKey}
          tickLine={false}
          axisLine={false}
          tickMargin={10}
        />
        <YAxis
          domain={yDomain}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        {series.map((item) => (
          <Area
            key={item.key}
            type="monotone"
            dataKey={item.key}
            stroke={item.color}
            strokeWidth={2}
            fill={`url(#wb-perf-${item.key})`}
            dot={{
              r: 3,
              strokeWidth: 2,
              stroke: 'var(--ds-surface-raised)',
              fill: item.color,
            }}
            activeDot={{
              r: 5,
              strokeWidth: 2,
              stroke: 'var(--ds-surface-raised)',
              fill: item.color,
            }}
            isAnimationActive={false}
          />
        ))}
      </AreaChart>
    </ChartContainer>
  );
}

/**
 * Grouped bar chart comparing previous vs latest period scores across departments.
 */
export function DepartmentComparisonBarChart({
  data = [],
  xKey = 'code',
  previousKey = 'previous_decent_work_score',
  latestKey = 'latest_decent_work_score',
  previousLabel = 'Periode Sebelumnya',
  latestLabel = 'Periode Terbaru',
  heightClass = 'h-64',
  className,
}) {
  const prefersReducedMotion = useReducedMotion();
  const chartConfig = {
    [previousKey]: { label: previousLabel, color: 'var(--ds-chart-purple-bold)' },
    [latestKey]: { label: latestLabel, color: 'var(--ds-chart-green-bold)' },
  };

  return (
    <ChartContainer
      config={chartConfig}
      className={cn('w-full aspect-auto', heightClass, className)}
    >
      <BarChart data={data} margin={{ top: 12, right: 12, left: -12, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--ds-border)" strokeDasharray="3 3" />
        <XAxis
          dataKey={xKey}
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
          dataKey={previousKey}
          fill={`var(--color-${previousKey})`}
          radius={[4, 4, 0, 0]}
          maxBarSize={24}
          isAnimationActive={!prefersReducedMotion}
          animationDuration={200}
          animationEasing="ease-out"
        />
        <Bar
          dataKey={latestKey}
          fill={`var(--color-${latestKey})`}
          radius={[4, 4, 0, 0]}
          maxBarSize={24}
          isAnimationActive={!prefersReducedMotion}
          animationDuration={200}
          animationEasing="ease-out"
        />
      </BarChart>
    </ChartContainer>
  );
}
