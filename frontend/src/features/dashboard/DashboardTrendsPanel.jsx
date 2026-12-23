import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertCircle, ArrowRight, Calendar, RotateCcw, TrendingDown, TrendingUp } from 'lucide-react';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { formatMonth, formatScore } from '@/lib/format';
import { extractApiError } from '@/services/api';
import { analyticsTrendService } from '@/services/analyticsTrendService';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  PerformanceLineChart,
  WorkloadTrendAreaChart,
} from '@/components/workbalance';

function buildAnalyticsExploreUrl(routePrefix, { departmentFilter, periodMonth, monthsCount, granularity }) {
  const params = new URLSearchParams();
  if (departmentFilter) params.set('department_id', departmentFilter);
  if (periodMonth) params.set('period_to', periodMonth);
  if (monthsCount && monthsCount !== '6') params.set('months', monthsCount);
  if (granularity && granularity !== 'monthly') params.set('granularity', granularity);
  const qs = params.toString();
  return `${routePrefix}/analytics-trends${qs ? `?${qs}` : ''}`;
}

export default function DashboardTrendsPanel({
  departmentFilter = '',
  periodMonth = '',
  routePrefix = '/manager',
}) {
  const [monthsCount, setMonthsCount] = useState('6');
  const [granularity, setGranularity] = useState('monthly');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [payload, setPayload] = useState(null);

  const loadTrends = useCallback(async (options) => {
    const silent = Boolean(options?.silent);
    if (!silent) {
      setLoading(true);
      setErrorMsg('');
    }

    try {
      const data = await analyticsTrendService.getTrends({
        department_id: departmentFilter || undefined,
        period_to: periodMonth || undefined,
        months: Number(monthsCount),
        granularity,
      });
      setPayload(data);
    } catch (err) {
      if (!silent) {
        setErrorMsg(
          extractApiError(err, 'Gagal memuat tren analitik multi-periode.').message
        );
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [departmentFilter, periodMonth, monthsCount, granularity]);

  useEffect(() => {
    loadTrends();
  }, [loadTrends]);

  useRefetchOnFocus(() => loadTrends({ silent: true }));

  const summary = payload?.summary || {};
  const monthlyChartData = useMemo(
    () =>
      (payload?.monthly_trends || []).map((row) => ({
        ...row,
        label: formatMonth(row.period_month),
      })),
    [payload]
  );
  const weeklyTrends = useMemo(() => payload?.weekly_trends || [], [payload]);

  const dwDelta = Number(summary.decent_work_delta || 0);
  const riskDelta = Number(summary.workload_risk_delta || 0);
  const exploreUrl = buildAnalyticsExploreUrl(routePrefix, {
    departmentFilter,
    periodMonth: periodMonth || summary.latest_period || '',
    monthsCount,
    granularity,
  });

  return (
    <section
      aria-label="Tren Analitik Multi-Periode"
      className="flex flex-col gap-4 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-5 shadow-[var(--ds-shadow-raised)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-heading text-[15px] font-semibold tracking-[-0.015em] text-foreground">
              {granularity === 'weekly'
                ? 'Tren Mingguan Workload Risk'
                : 'Tren Multi-Periode Decent Work & Workload Risk'}
            </h2>
            {!loading && !errorMsg && summary.latest_period && (
              <span className="inline-flex items-center gap-1 rounded-[4px] bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                <Calendar className="size-3" aria-hidden="true" />
                <span>
                  {summary.period_from ? formatMonth(summary.period_from) : '-'} s.d.{' '}
                  {formatMonth(summary.latest_period)}
                </span>
              </span>
            )}
          </div>

          {!loading && !errorMsg && summary.latest_period ? (
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground tabular-nums">
              <span className="inline-flex items-center gap-1">
                {dwDelta >= 0 ? (
                  <TrendingUp className="size-3.5 text-[var(--ds-text-success)]" aria-hidden="true" />
                ) : (
                  <TrendingDown className="size-3.5 text-[var(--ds-text-danger)]" aria-hidden="true" />
                )}
                <span>
                  Decent Work {dwDelta >= 0 ? '+' : ''}
                  {formatScore(dwDelta, '0.0', 1)} poin
                </span>
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                {riskDelta <= 0 ? (
                  <TrendingDown className="size-3.5 text-[var(--ds-text-success)]" aria-hidden="true" />
                ) : (
                  <TrendingUp className="size-3.5 text-[var(--ds-text-danger)]" aria-hidden="true" />
                )}
                <span>
                  Workload Risk {riskDelta >= 0 ? '+' : ''}
                  {formatScore(riskDelta, '0.0', 1)} poin
                </span>
              </span>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Sinkron otomatis dengan filter departemen dan periode aktif.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={monthsCount} onValueChange={setMonthsCount}>
            <SelectTrigger
              id="mgr-trend-months"
              size="sm"
              className="h-8 w-32 rounded-[6px] text-xs"
              aria-label="Rentang bulan tren"
            >
              <SelectValue placeholder="6 Bulan" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="3">3 Bulan</SelectItem>
                <SelectItem value="6">6 Bulan</SelectItem>
                <SelectItem value="12">12 Bulan</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          <Tabs value={granularity} onValueChange={setGranularity}>
            <TabsList className="h-8">
              <TabsTrigger value="monthly" className="px-2.5 text-xs">
                Bulanan
              </TabsTrigger>
              <TabsTrigger value="weekly" className="px-2.5 text-xs">
                Mingguan
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <Button variant="outline" size="sm" className="h-8 rounded-[6px]" asChild>
            <Link to={exploreUrl}>
              Eksplorasi Lengkap
              <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-60 w-full rounded-[6px]" />
      ) : errorMsg ? (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-[6px] border border-danger-border bg-danger-subtle p-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" />
            <div>
              <p className="text-xs font-semibold text-foreground">
                Gagal memuat tren analitik
              </p>
              <p className="text-xs text-muted-foreground">{errorMsg}</p>
            </div>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => loadTrends()}>
            <RotateCcw className="size-3.5" data-icon="inline-start" />
            Coba Lagi
          </Button>
        </div>
      ) : granularity === 'weekly' ? (
        weeklyTrends.length > 0 ? (
          <WorkloadTrendAreaChart
            data={weeklyTrends}
            xKey="period_week"
            referenceY={70}
            heightClass="h-60"
            series={[
              {
                key: 'avg_workload_risk_score',
                label: 'Workload Risk',
                color: 'var(--ds-chart-brand)',
              },
              {
                key: 'avg_weekly_hours_score',
                label: 'Skor Jam Kerja',
                color: 'var(--ds-chart-orange-bold)',
              },
              {
                key: 'avg_overtime_score',
                label: 'Skor Lembur',
                color: 'var(--ds-chart-red-bold)',
              },
            ]}
          />
        ) : (
          <div className="flex h-60 flex-col items-center justify-center rounded-[6px] border border-dashed border-border bg-[var(--ds-surface-sunken)] p-6 text-center">
            <Activity className="size-5 text-muted-foreground" />
            <p className="mt-2 text-xs font-medium text-foreground">
              Belum ada snapshot mingguan pada periode ini
            </p>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              Jalankan Hitung Ulang di halaman Risiko Beban Kerja untuk menyimpan snapshot mingguan.
            </p>
          </div>
        )
      ) : monthlyChartData.length > 0 ? (
        <PerformanceLineChart
          data={monthlyChartData}
          xKey="label"
          heightClass="h-60"
          series={[
            {
              key: 'decent_work_score',
              label: 'Decent Work Score',
              color: 'var(--ds-chart-green-bold)',
            },
            {
              key: 'avg_workload_risk_score',
              label: 'Workload Risk',
              color: 'var(--ds-chart-orange-bold)',
            },
          ]}
        />
      ) : (
        <div className="flex h-60 items-center justify-center rounded-[6px] border border-dashed border-border bg-[var(--ds-surface-sunken)] text-xs text-muted-foreground">
          Tidak ada data tren bulanan pada filter aktif.
        </div>
      )}
    </section>
  );
}
