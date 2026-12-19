import { Activity, Calendar } from 'lucide-react';
import { formatMonth } from '@/lib/format';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DepartmentComparisonBarChart,
  PerformanceLineChart,
  WorkloadTrendAreaChart,
} from '@/components/workbalance';

export function AnalyticsChartsSection({
  loading,
  granularity,
  summary,
  weeklyTrends,
  monthlyChartData,
  departmentComparison,
}) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Skeleton className="h-80 rounded-[8px] xl:col-span-7" />
        <Skeleton className="h-80 rounded-[8px] xl:col-span-5" />
      </div>
    );
  }

  return (
    <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <div className="flex flex-col gap-4 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-5 shadow-[var(--ds-shadow-raised)] xl:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-[15px] font-semibold tracking-[-0.015em] text-foreground">
              {granularity === 'weekly'
                ? 'Tren Mingguan Workload Risk & Sub-Indikator'
                : 'Tren Bulanan Decent Work vs Workload Risk'}
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
              <Calendar className="size-3.5" />
              <span>
                {summary.period_from ? formatMonth(summary.period_from) : '-'} s.d.{' '}
                {summary.period_to ? formatMonth(summary.period_to) : '-'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            {granularity === 'weekly' ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[var(--ds-chart-brand)]" />
                  Workload Risk
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[var(--ds-chart-orange-bold)]" />
                  Jam Kerja &amp; Lembur
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[var(--ds-chart-green-bold)]" />
                  Decent Work Score
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[var(--ds-chart-orange-bold)]" />
                  Workload Risk
                </span>
              </>
            )}
          </div>
        </div>

        {granularity === 'weekly' ? (
          weeklyTrends.length > 0 ? (
            <WorkloadTrendAreaChart
              data={weeklyTrends}
              xKey="period_week"
              referenceY={70}
              heightClass="h-64"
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
            <div className="flex h-64 flex-col items-center justify-center rounded-[6px] border border-dashed border-border bg-[var(--ds-surface-sunken)] p-6 text-center">
              <Activity className="size-6 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium text-foreground">
                Belum ada snapshot mingguan pada rentang periode ini
              </p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                Jalankan Hitung Ulang pada halaman Risiko Beban Kerja untuk menyimpan
                riwayat skor mingguan tim.
              </p>
            </div>
          )
        ) : monthlyChartData.length > 0 ? (
          <PerformanceLineChart
            data={monthlyChartData}
            xKey="label"
            heightClass="h-64"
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
          <div className="flex h-64 items-center justify-center rounded-[6px] border border-dashed border-border bg-[var(--ds-surface-sunken)] text-xs text-muted-foreground">
            Tidak ada data tren bulanan untuk ditampilkan.
          </div>
        )}
      </div>

      <div className="flex flex-col gap-4 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-5 shadow-[var(--ds-shadow-raised)] xl:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-[15px] font-semibold tracking-[-0.015em] text-foreground">
              Perbandingan Antar-Departemen
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {summary.previous_period ? formatMonth(summary.previous_period) : '-'} vs{' '}
              {summary.latest_period ? formatMonth(summary.latest_period) : '-'}
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[var(--ds-chart-purple-bold)]" />
              Sebelumnya
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[var(--ds-chart-green-bold)]" />
              Terbaru
            </span>
          </div>
        </div>

        {departmentComparison.length > 0 ? (
          <DepartmentComparisonBarChart
            data={departmentComparison}
            xKey="code"
            previousKey="previous_decent_work_score"
            latestKey="latest_decent_work_score"
            previousLabel={
              summary.previous_period
                ? formatMonth(summary.previous_period)
                : 'Periode Sebelumnya'
            }
            latestLabel={
              summary.latest_period
                ? formatMonth(summary.latest_period)
                : 'Periode Terbaru'
            }
            heightClass="h-64"
          />
        ) : (
          <div className="flex h-64 items-center justify-center rounded-[6px] border border-dashed border-border bg-[var(--ds-surface-sunken)] text-xs text-muted-foreground">
            Belum ada departemen aktif untuk dibandingkan.
          </div>
        )}
      </div>
    </section>
  );
}
