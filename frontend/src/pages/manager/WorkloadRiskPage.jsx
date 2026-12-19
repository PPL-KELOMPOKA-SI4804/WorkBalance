import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calculator, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/context/AuthContext';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { extractApiError } from '@/services/api';
import { workloadRiskService } from '@/services/workloadRiskService';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { DataTable } from '@/components/workbalance';
import { buildWorkloadRiskColumns } from '@/features/workloadRisk/workloadRiskColumns';
import { WorkloadRiskDetailSheet } from '@/features/workloadRisk/WorkloadRiskDetailSheet';
import { WorkloadRiskFilters } from '@/features/workloadRisk/WorkloadRiskFilters';
import { WorkloadRiskKpiGrid } from '@/features/workloadRisk/WorkloadRiskKpiGrid';
import { WorkloadRiskSubIndicators } from '@/features/workloadRisk/WorkloadRiskSubIndicators';
import { ALL_VALUE, buildSubIndicatorBars } from '@/features/workloadRisk/workloadRiskUtils';

export default function WorkloadRiskPage() {
  const { user } = useAuth();
  const isEmployee = user?.role === 'employee';
  const canRecalculate = user?.role === 'manager' || user?.role === 'admin';
  const routePrefix =
    user?.role === 'admin' ? '/admin' : user?.role === 'manager' ? '/manager' : '/employee';

  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [risks, setRisks] = useState([]);
  const [summary, setSummary] = useState({});
  const [thresholds, setThresholds] = useState({});
  const [departments, setDepartments] = useState([]);
  const [filtersMeta, setFiltersMeta] = useState({});

  const [periodWeek, setPeriodWeek] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [riskCategory, setRiskCategory] = useState(ALL_VALUE);
  const [overrideFilter, setOverrideFilter] = useState(ALL_VALUE);
  const [search, setSearch] = useState('');

  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedRisk, setSelectedRisk] = useState(null);

  const loadData = useCallback(async (options) => {
    const silent = Boolean(options?.silent);
    if (!silent) {
      setLoading(true);
      setErrorMsg('');
    }

    try {
      const data = await workloadRiskService.getWorkloadRisks({
        period_week: periodWeek,
        department_id: departmentFilter,
        risk_category: riskCategory === ALL_VALUE ? '' : riskCategory,
        is_overridden: overrideFilter === 'override' ? '1' : '',
        search: search.trim(),
      });

      setRisks(data?.workload_risks || []);
      setSummary(data?.summary || {});
      setThresholds(data?.thresholds || {});
      setDepartments(data?.departments || []);
      setFiltersMeta(data?.filters || {});
    } catch (err) {
      if (!silent) {
        setErrorMsg(extractApiError(err, 'Gagal memuat data Workload Risk.').message);
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [periodWeek, departmentFilter, riskCategory, overrideFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useRefetchOnFocus(() => loadData({ silent: true }));

  const handleRecalculate = useCallback(async () => {
    if (!canRecalculate) return;
    setRecalculating(true);
    try {
      const res = await workloadRiskService.recalculateWorkloadRisks({
        period_week: periodWeek || filtersMeta.period_week || '',
        department_id: departmentFilter,
      });
      const count = res?.data?.recalculated_count ?? 0;
      toast.success(
        res?.message || `Kalkulasi ulang tersimpan untuk ${count} pegawai aktif.`
      );
      markWorkspaceMutated('workload-risk');
      await loadData({ silent: true });
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal menghitung ulang Workload Risk.').message);
    } finally {
      setRecalculating(false);
    }
  }, [canRecalculate, departmentFilter, filtersMeta.period_week, loadData, periodWeek]);

  const openDetailSheet = useCallback(async (row) => {
    setSelectedRisk(row);
    setDetailSheetOpen(true);
    setDetailLoading(true);
    try {
      const fresh = await workloadRiskService.getWorkloadRisk(row.id);
      setSelectedRisk(fresh);
    } catch {
      // Keep snapshot if detail fetch fails
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        periodWeek ||
          departmentFilter ||
          riskCategory !== ALL_VALUE ||
          overrideFilter !== ALL_VALUE ||
          search.trim()
      ),
    [periodWeek, departmentFilter, riskCategory, overrideFilter, search]
  );

  const resetFilters = useCallback(() => {
    setPeriodWeek('');
    setDepartmentFilter('');
    setRiskCategory(ALL_VALUE);
    setOverrideFilter(ALL_VALUE);
    setSearch('');
  }, []);

  const avgFinal = Number(summary.avg_final_score || 0);
  const avgCategory =
    (summary.overridden_count ?? 0) > 0 || avgFinal >= 70
      ? 'high'
      : avgFinal >= 40
        ? 'medium'
        : 'low';

  const subIndicatorBars = useMemo(
    () => buildSubIndicatorBars(summary, thresholds),
    [summary, thresholds]
  );

  const columns = useMemo(() => buildWorkloadRiskColumns(isEmployee), [isEmployee]);

  return (
    <AppShell
      title={isEmployee ? 'Risiko Saya' : 'Risiko Beban Kerja'}
      breadcrumb={isEmployee ? 'Ruang Kerja' : 'Analitik'}
    >
      <div className="flex flex-col gap-6">
        <WorkloadRiskKpiGrid
          loading={loading}
          isEmployee={isEmployee}
          risks={risks}
          summary={summary}
          filtersMeta={filtersMeta}
          avgFinal={avgFinal}
          avgCategory={avgCategory}
        />

        {!errorMsg && (
          <WorkloadRiskSubIndicators
            isEmployee={isEmployee}
            filtersMeta={filtersMeta}
            loading={loading}
            risksCount={risks.length}
            subIndicatorBars={subIndicatorBars}
          />
        )}

        <DataTable
          title={isEmployee ? 'Riwayat Risiko' : 'Matriks Risiko Pegawai'}
          countLabel="rekaman"
          columns={columns}
          data={risks}
          loading={loading}
          error={errorMsg}
          onRetry={loadData}
          searchable={!isEmployee}
          searchValue={search}
          onSearchChange={isEmployee ? undefined : setSearch}
          searchPlaceholder="Cari nama atau kode..."
          pageSize={10}
          onRowClick={openDetailSheet}
          emptyTitle={
            hasActiveFilters ? 'Tidak ada data sesuai filter' : 'Belum ada data analisis'
          }
          emptyDescription={
            hasActiveFilters
              ? 'Sesuaikan minggu, departemen, atau filter risiko.'
              : 'Jalankan kalkulasi untuk memproses beban kerja minggu ini.'
          }
          emptyAction={
            <div className="flex flex-wrap items-center justify-center gap-2">
              {hasActiveFilters && (
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  <RotateCcw data-icon="inline-start" />
                  Reset Filter
                </Button>
              )}
              {canRecalculate && (
                <Button
                  variant="default"
                  size="sm"
                  onClick={handleRecalculate}
                  disabled={recalculating}
                >
                  <Calculator data-icon="inline-start" />
                  Hitung Ulang
                </Button>
              )}
            </div>
          }
          filterSlot={
            <WorkloadRiskFilters
              isEmployee={isEmployee}
              periodWeek={periodWeek}
              defaultPeriodWeek={filtersMeta.period_week}
              onPeriodWeekChange={setPeriodWeek}
              departmentFilter={departmentFilter}
              onDepartmentChange={setDepartmentFilter}
              departments={departments}
              riskCategory={riskCategory}
              onRiskCategoryChange={setRiskCategory}
              overrideFilter={overrideFilter}
              onOverrideFilterChange={setOverrideFilter}
              hasActiveFilters={hasActiveFilters}
              onReset={resetFilters}
            />
          }
          actionsSlot={
            canRecalculate ? (
              <Button
                variant="default"
                size="sm"
                onClick={handleRecalculate}
                disabled={recalculating}
              >
                {recalculating ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <Calculator data-icon="inline-start" />
                )}
                {recalculating ? 'Menghitung...' : 'Hitung Ulang'}
              </Button>
            ) : undefined
          }
        />
      </div>

      <WorkloadRiskDetailSheet
        open={detailSheetOpen}
        onOpenChange={setDetailSheetOpen}
        selectedRisk={selectedRisk}
        detailLoading={detailLoading}
        isEmployee={isEmployee}
        routePrefix={routePrefix}
      />
    </AppShell>
  );
}
