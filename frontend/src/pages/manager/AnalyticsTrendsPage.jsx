import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  AlertCircle,
  Calendar,
  Lock,
  RotateCcw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { formatMonth } from '@/lib/format';
import { extractApiError } from '@/services/api';
import { analyticsTrendService } from '@/services/analyticsTrendService';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  DataTable,
  DepartmentComparisonBarChart,
  FormSheet,
  IssueKeyChip,
  KpiStatCard,
  MonthPicker,
  PerformanceLineChart,
  StatusBadge,
  WorkloadTrendAreaChart,
} from '@/components/workbalance';

const ALL_VALUE = '__all__';

const DIMENSION_LABELS = [
  { key: 'dim_workload_score', label: 'Waktu Kerja & Beban' },
  { key: 'dim_wlb_score', label: 'Keseimbangan Kerja-Hidup' },
  { key: 'dim_compensation_score', label: 'Kelengkapan Kompensasi' },
  { key: 'dim_safety_score', label: 'Keselamatan Kerja (K3)' },
  { key: 'dim_voice_score', label: 'Suara Pekerja (Agregat NFR-02)' },
  { key: 'dim_competency_score', label: 'Pengembangan Kompetensi' },
];

function formatDelta(val) {
  const num = Number(val || 0);
  if (num > 0) return `+${num.toFixed(1)}`;
  if (num < 0) return num.toFixed(1);
  return '0.0';
}

function getScoreTone(score) {
  const num = Number(score || 0);
  if (num >= 75) return 'good';
  if (num >= 50) return 'needs_attention';
  return 'action_priority';
}

export default function AnalyticsTrendsPage() {
  const prefersReducedMotion = useReducedMotion();

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [payload, setPayload] = useState(null);

  // Filters
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [monthsCount, setMonthsCount] = useState('6');
  const [periodFrom, setPeriodFrom] = useState('');
  const [periodTo, setPeriodTo] = useState('');
  const [granularity, setGranularity] = useState('monthly');

  // Detail Drawer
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

  const resetFilters = () => {
    setDepartmentFilter('');
    setMonthsCount('6');
    setPeriodFrom('');
    setPeriodTo('');
    setGranularity('monthly');
  };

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

  const columns = useMemo(
    () => [
      {
        accessorFn: (row) => row.name || '-',
        id: 'department',
        header: 'Departemen',
        size: 225,
        minSize: 155,
        maxSize: 360,
        cell: ({ row }) => {
          const item = row.original;
          const label = item.code ? `${item.code} · ${item.name}` : item.name;
          return (
            <div className="flex min-w-0 items-center gap-2" title={label}>
              {item.code && <IssueKeyChip code={item.code} size="sm" />}
              <span className="min-w-0 truncate text-xs font-medium text-foreground">
                {item.name || '-'}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: 'active_employees_count',
        header: 'Pegawai',
        size: 100,
        minSize: 84,
        maxSize: 140,
        cell: ({ row }) => (
          <span className="block truncate text-xs font-medium text-foreground tabular-nums">
            {row.original.active_employees_count ?? 0} aktif
          </span>
        ),
      },
      {
        accessorKey: 'latest_workload_risk',
        header: 'Workload Risk',
        size: 145,
        minSize: 120,
        maxSize: 210,
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span className="w-10 text-xs font-semibold text-foreground tabular-nums">
              {Number(row.original.latest_workload_risk || 0).toFixed(1)}
            </span>
            <StatusBadge status={row.original.risk_category} />
          </div>
        ),
      },
      {
        accessorKey: 'workload_risk_delta',
        header: 'Delta Risiko',
        size: 115,
        minSize: 96,
        maxSize: 165,
        cell: ({ row }) => {
          const delta = Number(row.original.workload_risk_delta || 0);
          const toneClass =
            delta < 0
              ? 'text-success'
              : delta > 0
                ? 'text-danger'
                : 'text-muted-foreground';
          return (
            <span className={`block truncate text-xs font-semibold tabular-nums ${toneClass}`}>
              {formatDelta(delta)}
            </span>
          );
        },
      },
      {
        accessorKey: 'latest_decent_work_score',
        header: 'Decent Work',
        size: 125,
        minSize: 100,
        maxSize: 180,
        cell: ({ row }) => (
          <span className="block truncate text-xs font-semibold text-foreground tabular-nums">
            {Number(row.original.latest_decent_work_score || 0).toFixed(1)} / 100
          </span>
        ),
      },
      {
        accessorKey: 'decent_work_delta',
        header: 'Delta Skor',
        size: 115,
        minSize: 96,
        maxSize: 165,
        cell: ({ row }) => {
          const delta = Number(row.original.decent_work_delta || 0);
          const toneClass =
            delta > 0
              ? 'text-success'
              : delta < 0
                ? 'text-danger'
                : 'text-muted-foreground';
          return (
            <span className={`block truncate text-xs font-semibold tabular-nums ${toneClass}`}>
              {formatDelta(delta)}
            </span>
          );
        },
      },
      {
        accessorKey: 'high_risk_employees_count',
        header: 'Tinggi / Override',
        size: 150,
        minSize: 125,
        maxSize: 210,
        cell: ({ row }) => (
          <span className="block truncate text-xs text-muted-foreground tabular-nums">
            {row.original.high_risk_employees_count ?? 0} tinggi ·{' '}
            {row.original.overridden_employees_count ?? 0} override
          </span>
        ),
      },
      {
        accessorKey: 'status_category',
        header: 'Status Kerja Layak',
        size: 155,
        minSize: 125,
        maxSize: 220,
        cell: ({ row }) => <StatusBadge status={row.original.status_category} />,
      },
      {
        accessorKey: 'trend_direction',
        header: 'Arah Tren',
        size: 150,
        minSize: 125,
        maxSize: 210,
        cell: ({ row }) => <StatusBadge status={row.original.trend_direction} />,
      },
    ],
    []
  );

  const dwScore = Number(summary.latest_decent_work_score || 0);
  const dwDelta = Number(summary.decent_work_delta || 0);
  const riskScore = Number(summary.latest_workload_risk || 0);
  const riskDelta = Number(summary.workload_risk_delta || 0);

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
        {/* Filter Toolbar */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-3.5 shadow-[var(--ds-shadow-raised)]">
          <div className="flex flex-wrap items-center gap-2">
            <Select
              name="filter_department_id"
              value={departmentFilter || ALL_VALUE}
              onValueChange={(val) => setDepartmentFilter(val === ALL_VALUE ? '' : val)}
            >
              <SelectTrigger
                id="trends-filter-department"
                size="sm"
                aria-label="Filter Departemen"
                className="h-8 w-48 rounded-[6px] text-xs"
              >
                <SelectValue placeholder="Semua Departemen" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_VALUE}>Semua Departemen</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={String(dept.id)}>
                      <span className="inline-flex items-center gap-2">
                        <span className="font-mono text-xs text-muted-foreground">
                          {dept.code}
                        </span>
                        <span>{dept.name}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              name="filter_months"
              value={monthsCount}
              onValueChange={(val) => {
                setMonthsCount(val);
                setPeriodFrom('');
                setPeriodTo('');
              }}
            >
              <SelectTrigger
                id="trends-filter-months"
                size="sm"
                aria-label="Rentang Bulan"
                className="h-8 w-40 rounded-[6px] text-xs"
              >
                <SelectValue placeholder="Rentang Bulan" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="3">3 Bulan Terakhir</SelectItem>
                  <SelectItem value="4">4 Bulan Terakhir</SelectItem>
                  <SelectItem value="6">6 Bulan Terakhir</SelectItem>
                  <SelectItem value="12">12 Bulan Terakhir</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>

            <div className="w-40">
              <MonthPicker
                id="trends-period-from"
                size="sm"
                clearable
                placeholder="Dari bulan"
                ariaLabel="Periode Awal"
                value={periodFrom}
                onChange={setPeriodFrom}
              />
            </div>

            <div className="w-40">
              <MonthPicker
                id="trends-period-to"
                size="sm"
                clearable
                placeholder="Sampai bulan"
                ariaLabel="Periode Akhir"
                value={periodTo}
                onChange={setPeriodTo}
              />
            </div>

            <AnimatePresence initial={false}>
              {hasActiveFilters && (
                <motion.div
                  key="trends-reset"
                  initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={resetFilters}
                  >
                    <RotateCcw className="size-4" data-icon="inline-start" />
                    Reset
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <Tabs value={granularity} onValueChange={setGranularity}>
            <TabsList>
              <TabsTrigger value="monthly" className="text-xs">
                Bulanan
              </TabsTrigger>
              <TabsTrigger value="weekly" className="text-xs">
                Mingguan
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </section>

        {/* Error State */}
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

        {/* Row 1: 4 KPI Cards */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <Skeleton key={n} className="h-32 rounded-[8px]" />
            ))}
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiStatCard
              label="Decent Work Score"
              value={dwScore.toFixed(1)}
              statusTone={
                dwScore >= 75 ? 'success' : dwScore >= 50 ? 'warning' : 'danger'
              }
              statusLabel={`Delta ${formatDelta(dwDelta)} vs ${
                summary.previous_period ? formatMonth(summary.previous_period) : '-'
              }`}
            />

            <KpiStatCard
              label="Rata-Rata Workload Risk"
              value={riskScore.toFixed(1)}
              statusTone={
                riskScore >= 70 ? 'danger' : riskScore >= 40 ? 'warning' : 'success'
              }
              statusLabel={`Delta ${formatDelta(riskDelta)} vs periode lalu`}
            />

            <KpiStatCard
              label="Risiko Tinggi Terbaru"
              value={summary.total_high_risk_latest ?? 0}
              unit="pegawai"
              statusTone={(summary.total_high_risk_latest ?? 0) > 0 ? 'danger' : 'success'}
              statusLabel={`${summary.total_overridden_latest ?? 0} Override PP 35/2021`}
            />

            <KpiStatCard
              label="Arah Tren Departemen"
              value={summary.improving_departments_count ?? 0}
              unit="membaik"
              statusTone="info"
              statusLabel={`${summary.stable_departments_count ?? 0} stabil · ${
                summary.declining_departments_count ?? 0
              } perlu perhatian`}
            />
          </section>
        )}

        {/* Row 2: Multi-Period Trend Chart + Department Comparison Bar Chart */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <Skeleton className="h-80 rounded-[8px] xl:col-span-7" />
            <Skeleton className="h-80 rounded-[8px] xl:col-span-5" />
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            {/* Left 7 Cols: Time-Series Line/Area Chart */}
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

            {/* Right 5 Cols: Department Previous vs Latest Comparison */}
            <div className="flex flex-col gap-4 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-5 shadow-[var(--ds-shadow-raised)] xl:col-span-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-heading text-[15px] font-semibold tracking-[-0.015em] text-foreground">
                    Perbandingan Antar-Departemen
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                    {summary.previous_period ? formatMonth(summary.previous_period) : '-'}{' '}
                    vs {summary.latest_period ? formatMonth(summary.latest_period) : '-'}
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
        )}

        {/* Row 3: Department Trend Comparison Table */}
        <DataTable
          title="Matriks Perbandingan Tren Departemen"
          countLabel="departemen"
          columns={columns}
          data={departmentComparison}
          loading={loading}
          error={errorMsg}
          onRetry={loadTrends}
          pageSize={10}
          onRowClick={(row) => setSelectedDeptRow(row)}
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

      {/* 2-Column Jira Issue Detail Drawer: 6 Dimensions Breakdown */}
      <FormSheet
        open={Boolean(selectedDeptRow)}
        onOpenChange={(open) => {
          if (!open) setSelectedDeptRow(null);
        }}
        title={selectedDeptRow ? selectedDeptRow.name : 'Rincian Dimensi Departemen'}
        description={
          summary.latest_period
            ? `Rincian 6 dimensi Decent Work pada ${formatMonth(summary.latest_period)}`
            : undefined
        }
        headerBadge={
          selectedDeptRow && (
            <>
              {selectedDeptRow.code && <IssueKeyChip code={selectedDeptRow.code} />}
              <StatusBadge status={selectedDeptRow.status_category} />
              <StatusBadge status={selectedDeptRow.trend_direction} />
            </>
          )
        }
        metaTitle="Ringkasan Unit"
        metaPanel={
          selectedDeptRow && (
            <dl className="flex flex-col gap-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Departemen</dt>
                <dd className="text-right font-medium text-foreground">
                  {selectedDeptRow.name}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Pegawai Aktif</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {selectedDeptRow.active_employees_count ?? 0} aktif
                </dd>
              </div>
              <Separator />
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Decent Work</dt>
                <dd className="flex items-center gap-1.5 font-semibold text-foreground tabular-nums">
                  <span>{Number(selectedDeptRow.latest_decent_work_score || 0).toFixed(1)}</span>
                  <span
                    className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${
                      Number(selectedDeptRow.decent_work_delta || 0) >= 0
                        ? 'text-success'
                        : 'text-danger'
                    }`}
                  >
                    {Number(selectedDeptRow.decent_work_delta || 0) >= 0 ? (
                      <TrendingUp className="size-3" />
                    ) : (
                      <TrendingDown className="size-3" />
                    )}
                    {formatDelta(selectedDeptRow.decent_work_delta)}
                  </span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Workload Risk</dt>
                <dd className="font-semibold text-foreground tabular-nums">
                  {Number(selectedDeptRow.latest_workload_risk || 0).toFixed(1)} (
                  {formatDelta(selectedDeptRow.workload_risk_delta)})
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Risiko Tinggi / Override</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {selectedDeptRow.high_risk_employees_count ?? 0} tinggi ·{' '}
                  {selectedDeptRow.overridden_employees_count ?? 0} PP 35
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Kategori Risiko</dt>
                <dd>
                  <StatusBadge status={selectedDeptRow.risk_category} />
                </dd>
              </div>
            </dl>
          )
        }
        footer={
          <Button variant="outline" onClick={() => setSelectedDeptRow(null)}>
            Tutup
          </Button>
        }
      >
        {selectedDeptRow && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-4">
              <h4 className="text-[11px] font-bold tracking-[0.04em] text-[var(--ds-text-subtlest)] uppercase">
                Komposisi 6 Dimensi Decent Work
              </h4>

              {DIMENSION_LABELS.map(({ key, label }) => {
                const val = Number(selectedDeptRow.dimensions?.[key] ?? 0);
                return (
                  <div key={key} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-foreground">{label}</span>
                      <span className="font-semibold text-foreground tabular-nums">
                        {val.toFixed(1)} / 100
                      </span>
                    </div>
                    <Progress value={Math.min(100, Math.max(0, val))} className="h-2" />
                  </div>
                );
              })}
            </div>

            <div className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">
                  Ringkasan Kategori Periode Terbaru
                </span>
                <StatusBadge status={getScoreTone(selectedDeptRow.latest_decent_work_score)} />
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                Data disajikan dalam bentuk agregat unit departemen untuk mendukung keputusan
                redistribusi beban kerja dan peningkatan kondisi kerja tanpa mengekspos skor
                survei individu (NFR-02).
              </p>
            </div>
          </div>
        )}
      </FormSheet>
    </AppShell>
  );
}
