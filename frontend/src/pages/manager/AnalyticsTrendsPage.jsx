import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Lock, RotateCcw } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { formatMonth } from '@/lib/format';
import { extractApiError } from '@/services/api';
import { analyticsTrendService } from '@/services/analyticsTrendService';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/workbalance';
import { AnalyticsChartsSection } from '@/features/analytics/AnalyticsChartsSection';
import { buildDepartmentComparisonColumns } from '@/features/analytics/analyticsColumns';
import { AnalyticsDepartmentDetailSheet } from '@/features/analytics/AnalyticsDepartmentDetailSheet';
import { AnalyticsFilterToolbar } from '@/features/analytics/AnalyticsFilterToolbar';
import { AnalyticsKpiGrid } from '@/features/analytics/AnalyticsKpiGrid';

export default function AnalyticsTrendsPage() {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [payload, setPayload] = useState(null);

  const [departmentFilter, setDepartmentFilter] = useState('');
  const [monthsCount, setMonthsCount] = useState('6');
  const [periodFrom, setPeriodFrom] = useState('');
  const [periodTo, setPeriodTo] = useState('');
  const [granularity, setGranularity] = useState('monthly');
  const [selectedDeptRow, setSelectedDeptRow] = useState(null);

  const loadTrends = useCallback(async (options) => {
    const silent = Boolean(options?.silent);
    if (!silent) {
      setLoading(true);
      setErrorMsg('');
    }

    try {
      const data = await analyticsTrendService.getTrends({
        department_id: departmentFilter,
        months: periodFrom && periodTo ? undefined : Number(monthsCount),
        period_from: periodFrom || undefined,
        period_to: periodTo || undefined,
        granularity,
      });
      setPayload(data);
    } catch (err) {
      if (!silent) {
        setErrorMsg(
          extractApiError(err, 'Gagal memuat data tren analitik antar-periode.').message
        );
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [departmentFilter, monthsCount, periodFrom, periodTo, granularity]);

  useEffect(() => {
    loadTrends();
  }, [loadTrends]);

  useRefetchOnFocus(() => loadTrends({ silent: true }));

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        departmentFilter ||
          periodFrom ||
          periodTo ||
          monthsCount !== '6' ||
          granularity !== 'monthly'
      ),
    [departmentFilter, periodFrom, periodTo, monthsCount, granularity]
  );

  const handleMonthsChange = useCallback((val) => {
    setMonthsCount(val);
    setPeriodFrom('');
    setPeriodTo('');
  }, []);

  const resetFilters = useCallback(() => {
    setDepartmentFilter('');
    setMonthsCount('6');
    setPeriodFrom('');
    setPeriodTo('');
    setGranularity('monthly');
  }, []);

  const closeDetailSheet = useCallback(() => {
    setSelectedDeptRow(null);
  }, []);

  const departments = payload?.departments || [];
  const summary = payload?.summary || {};
  const monthlyTrends = useMemo(() => payload?.monthly_trends || [], [payload]);
  const weeklyTrends = useMemo(() => payload?.weekly_trends || [], [payload]);
  const departmentComparison = useMemo(
    () => payload?.department_comparison || [],
    [payload]
  );

  const monthlyChartData = useMemo(
    () =>
      monthlyTrends.map((row) => ({
        ...row,
        label: formatMonth(row.period_month),
      })),
    [monthlyTrends]
  );

  const columns = useMemo(() => buildDepartmentComparisonColumns(), []);

  return (
    <AppShell
      title="Tren Analitik"
      breadcrumb="Analitik"
      headerExtra={
        <Badge variant="outline" className="hidden gap-1.5 text-xs font-normal sm:inline-flex">
          <Lock className="size-3 text-primary" />
          <span>NFR-02 · Agregat departemen</span>
        </Badge>
      }
    >
      <div className="flex flex-col gap-6">
        <AnalyticsFilterToolbar
          departments={departments}
          departmentFilter={departmentFilter}
          onDepartmentChange={setDepartmentFilter}
          monthsCount={monthsCount}
          onMonthsChange={handleMonthsChange}
          periodFrom={periodFrom}
          onPeriodFromChange={setPeriodFrom}
          periodTo={periodTo}
          onPeriodToChange={setPeriodTo}
          granularity={granularity}
          onGranularityChange={setGranularity}
          hasActiveFilters={hasActiveFilters}
          onReset={resetFilters}
        />

        {errorMsg && !loading && (
          <div
            role="alert"
            className="flex flex-col items-start justify-between gap-4 rounded-[8px] border border-danger-border bg-danger-subtle p-5 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 size-5 shrink-0 text-danger" />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Gagal Memuat Tren Analitik
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">{errorMsg}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={loadTrends}>
              <RotateCcw className="size-4" data-icon="inline-start" />
              Coba Lagi
            </Button>
          </div>
        )}

        <AnalyticsKpiGrid loading={loading} summary={summary} />

        <AnalyticsChartsSection
          loading={loading}
          granularity={granularity}
          summary={summary}
          weeklyTrends={weeklyTrends}
          monthlyChartData={monthlyChartData}
          departmentComparison={departmentComparison}
        />

        <DataTable
          title="Matriks Perbandingan Tren Departemen"
          countLabel="departemen"
          columns={columns}
          data={departmentComparison}
          loading={loading}
          error={errorMsg}
          onRetry={loadTrends}
          pageSize={10}
          onRowClick={setSelectedDeptRow}
          emptyTitle="Tidak ada data perbandingan departemen"
          emptyDescription="Pilih rentang periode lain atau reset filter untuk melihat perbandingan departemen."
          emptyAction={
            hasActiveFilters ? (
              <Button variant="outline" size="sm" onClick={resetFilters}>
                <RotateCcw className="size-4" data-icon="inline-start" />
                Reset Filter
              </Button>
            ) : undefined
          }
        />
      </div>

      <AnalyticsDepartmentDetailSheet
        selectedDeptRow={selectedDeptRow}
        latestPeriod={summary.latest_period}
        onClose={closeDetailSheet}
      />
    </AppShell>
  );
}
