import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertCircle, ArrowRight, Clock, RotateCcw } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/context/AuthContext';
import { formatDate, formatMonth } from '@/lib/format';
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
  DataTable,
  HeroBentoCard,
  MonthPicker,
} from '@/components/workbalance';
import { ALL_VALUE, getGreetingName } from '@/features/dashboard/dashboardUtils';
import DepartmentComparisonPanel from '@/features/dashboard/DepartmentComparisonPanel';
import DashboardTrendsPanel from '@/features/dashboard/DashboardTrendsPanel';
import EmployeeRiskDetailSheet from '@/features/dashboard/EmployeeRiskDetailSheet';
import ManagerActionableRow from '@/features/dashboard/ManagerActionableRow';
import { buildManagerEmployeeColumns } from '@/features/dashboard/managerDashboardColumns';
import ManagerInsightsSidebar from '@/features/dashboard/ManagerInsightsSidebar';
import MetricProvenanceSheet from '@/features/dashboard/MetricProvenanceSheet';
import { useManagerDashboard } from '@/features/dashboard/useManagerDashboard';

export default function ManagerDashboardPage() {
  const { user } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const routePrefix = user?.role === 'admin' ? '/admin' : '/manager';
  const greetingName = getGreetingName(user);
  const state = useManagerDashboard({ user, routePrefix });
  const employeeColumns = useMemo(() => buildManagerEmployeeColumns(), []);

  return (
    <AppShell
      title="Kondisi Kerja Tim"
      pageTitle={`Halo, ${greetingName}`}
      breadcrumb="Analitik"
      headerExtra={
        <span className="inline-flex h-6 items-center gap-1.5 rounded-[4px] border border-border bg-[var(--ds-surface-raised)] px-2 text-xs font-medium text-muted-foreground tabular-nums">
          <Clock className="size-3.5 text-[var(--ds-icon-brand)]" aria-hidden="true" />
          <span>
            {formatDate(state.activeFiltersMeta.week_start)} s.d.{' '}
            {formatDate(state.activeFiltersMeta.week_end)}
          </span>
        </span>
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={state.departmentFilter || ALL_VALUE}
            onValueChange={(val) => state.setDepartmentFilter(val === ALL_VALUE ? '' : val)}
          >
            <SelectTrigger
              id="mgr-dept-filter"
              size="sm"
              className="h-8 w-48 rounded-[6px] text-xs"
            >
              <SelectValue placeholder="Semua Departemen" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>Semua Departemen</SelectItem>
                {state.departments.map((dept) => (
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

          <MonthPicker
            id="mgr-period-month"
            size="sm"
            value={state.periodMonth || state.activeFiltersMeta.period_month || ''}
            onChange={state.setPeriodMonth}
            clearable={Boolean(state.periodMonth)}
            placeholder="Pilih bulan"
            ariaLabel="Filter periode bulan"
            className="w-44"
          />

          <AnimatePresence initial={false}>
            {state.hasActiveFilters && (
              <motion.div
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.14 }}
              >
                <Button type="button" variant="ghost" size="sm" onClick={state.resetFilters}>
                  <RotateCcw data-icon="inline-start" />
                  Reset
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        {state.errorMsg && (
          <div className="flex flex-col items-start justify-between gap-4 rounded-[8px] border border-danger-border bg-[var(--ds-surface-raised)] p-5 shadow-[var(--ds-shadow-raised)] sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 size-5 shrink-0 text-danger" />
              <div className="flex flex-col gap-0.5">
                <h3 className="text-sm font-semibold text-foreground">
                  Gagal Memuat Kondisi Kerja Tim
                </h3>
                <p className="text-xs text-muted-foreground">{state.errorMsg}</p>
              </div>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={state.loadDashboard}>
              Coba Lagi
            </Button>
          </div>
        )}

        {state.loading && !state.dashboard && !state.errorMsg && (
          <div className="flex flex-col gap-6">
            <Skeleton className="h-[340px] w-full rounded-[8px]" />
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <Skeleton className="h-96 rounded-[8px] xl:col-span-8" />
              <Skeleton className="h-96 rounded-[8px] xl:col-span-4" />
            </div>
          </div>
        )}

        {!state.errorMsg && state.dashboard && (
          <>
            <HeroBentoCard
              metrics={state.heroMetrics}
              chartTitle="Perbandingan Departemen"
              chartSubtitle={`Ringkasan ${state.departmentComparison.length} departemen · ${formatMonth(
                state.activeFiltersMeta.period_month
              )}`}
              chartLegend={
                state.deptView === 'chart' && state.deptChartData.length > 0 ? (
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-[var(--ds-chart-green-bold)]" />
                      Decent Work
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-[var(--ds-chart-orange-bold)]" />
                      Workload Risk
                    </span>
                  </>
                ) : null
              }
              chartActions={
                <Tabs value={state.deptView} onValueChange={state.setDeptView}>
                  <TabsList className="h-8">
                    <TabsTrigger value="chart" className="px-2.5 text-xs">
                      Grafik
                    </TabsTrigger>
                    <TabsTrigger value="breakdown" className="px-2.5 text-xs">
                      Rincian ({state.departmentComparison.length})
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              }
            >
              <DepartmentComparisonPanel
                deptView={state.deptView}
                deptChartData={state.deptChartData}
                departmentComparison={state.departmentComparison}
                prefersReducedMotion={prefersReducedMotion}
              />
            </HeroBentoCard>

            <DashboardTrendsPanel
              departmentFilter={state.departmentFilter}
              periodMonth={state.periodMonth || state.activeFiltersMeta.period_month || ''}
              routePrefix={routePrefix}
            />

            <section className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
              <div className="xl:col-span-8">
                <DataTable
                  title="Prioritas Redistribusi"
                  countLabel="pegawai"
                  columns={employeeColumns}
                  data={state.filteredEmployeePriorities}
                  loading={state.loading}
                  searchValue={state.search}
                  onSearchChange={state.setSearch}
                  searchPlaceholder="Cari nama atau jabatan..."
                  pageSize={8}
                  onRowClick={(emp) => state.setSelectedEmployee(emp)}
                  emptyTitle="Tidak ada pegawai sesuai filter"
                  emptyDescription="Ubah pilihan risiko atau kata kunci pencarian."
                  actionsSlot={
                    <Button variant="outline" size="sm" className="h-8 rounded-[6px]" asChild>
                      <Link to={`${routePrefix}/workload-risk`}>
                        Matriks Risiko
                        <ArrowRight data-icon="inline-end" />
                      </Link>
                    </Button>
                  }
                  filterSlot={
                    <Select value={state.riskFilter} onValueChange={state.setRiskFilter}>
                      <SelectTrigger
                        id="mgr-risk-filter"
                        size="sm"
                        className="h-8 w-40 rounded-[6px] text-xs"
                      >
                        <SelectValue placeholder="Semua Risiko" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value={ALL_VALUE}>Semua Risiko</SelectItem>
                          <SelectItem value="high">Risiko Tinggi</SelectItem>
                          <SelectItem value="medium">Risiko Sedang</SelectItem>
                          <SelectItem value="low">Risiko Rendah</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  }
                />
              </div>

              <ManagerInsightsSidebar
                kpi={state.kpi}
                periodMonth={state.activeFiltersMeta.period_month}
                periodWeek={state.activeFiltersMeta.period_week}
                dimensions={state.dimensions}
                workloadBreakdown={state.workloadBreakdown}
                surveySummary={state.surveySummary}
                activeDonutMetric={state.donutMetric}
                onDonutMetricChange={state.setDonutMetric}
                onOpenMetricProvenance={state.setProvenanceMetric}
              />
            </section>

            <ManagerActionableRow
              priorityHighlights={state.priorityHighlights}
              issuesSummary={state.issuesSummary}
              routePrefix={routePrefix}
              resolveContextualRoute={state.resolveContextualRoute}
            />
          </>
        )}
      </div>

      <EmployeeRiskDetailSheet
        employee={state.selectedEmployee}
        routePrefix={routePrefix}
        onClose={() => state.setSelectedEmployee(null)}
      />

      <MetricProvenanceSheet
        metricKey={state.provenanceMetric}
        kpi={state.kpi}
        dimensions={state.dimensions}
        decentWorkMeta={state.decentWorkMeta}
        workloadBreakdown={state.workloadBreakdown}
        filtersMeta={state.activeFiltersMeta}
        scopeLabel={state.activeScopeLabel}
        routePrefix={routePrefix}
        onClose={() => state.setProvenanceMetric(null)}
      />
    </AppShell>
  );
}
