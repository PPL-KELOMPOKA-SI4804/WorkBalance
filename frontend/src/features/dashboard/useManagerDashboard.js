import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  MessageSquareWarning,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { formatScore } from '@/lib/format';
import { extractApiError } from '@/services/api';
import { managerDashboardService } from '@/services/managerDashboardService';
import { ALL_VALUE } from './dashboardUtils';

const EMPTY_ISSUES_SUMMARY = {
  counts: { total: 0, open: 0, in_progress: 0, resolved: 0, resolution_rate: 100 },
  by_category: [],
  active_issues: [],
};

export function useManagerDashboard({ user, routePrefix }) {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [dashboard, setDashboard] = useState(null);

  const [departmentFilter, setDepartmentFilter] = useState('');
  const [periodMonth, setPeriodMonth] = useState('');
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState(ALL_VALUE);
  const [deptView, setDeptView] = useState('chart');
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [donutMetric, setDonutMetric] = useState('decent-work');
  const [provenanceMetric, setProvenanceMetric] = useState(null);

  const loadDashboard = useCallback(async (options) => {
    const silent = Boolean(options?.silent);
    if (!silent) {
      setLoading(true);
      setErrorMsg('');
    }

    try {
      const data = await managerDashboardService.getDashboardSummary({
        department_id: departmentFilter,
        period_month: periodMonth,
        search: search.trim(),
      });
      setDashboard(data);
    } catch (err) {
      if (!silent) {
        setErrorMsg(
          extractApiError(
            err,
            'Gagal memuat ringkasan kondisi kerja tim.'
          ).message
        );
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [departmentFilter, periodMonth, search]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useRefetchOnFocus(() => loadDashboard({ silent: true }));

  const departments = dashboard?.departments || [];
  const kpi = dashboard?.kpi_summary || {};
  const dimensions = dashboard?.decent_work_dimensions || [];
  const decentWorkMeta = dashboard?.decent_work_meta || null;
  const workloadBreakdown = dashboard?.workload_risk_breakdown || null;
  const departmentComparison = dashboard?.department_comparison || [];
  const employeePrioritiesAll = dashboard?.employee_priorities || [];
  const issuesSummary = dashboard?.workplace_issues_summary || EMPTY_ISSUES_SUMMARY;
  const surveySummary = dashboard?.survey_wellbeing_summary || {};
  const priorityHighlights = dashboard?.priority_highlights || [];
  const activeFiltersMeta = dashboard?.filters || {};

  const activeScopeLabel = useMemo(() => {
    if (!departmentFilter) return 'Semua Departemen';
    const found = departments.find((dept) => String(dept.id) === String(departmentFilter));
    return found ? `${found.code} - ${found.name}` : 'Departemen Terpilih';
  }, [departmentFilter, departments]);

  const filteredEmployeePriorities = useMemo(() => {
    if (!riskFilter || riskFilter === ALL_VALUE) return employeePrioritiesAll;
    return employeePrioritiesAll.filter((emp) => emp.risk_category === riskFilter);
  }, [employeePrioritiesAll, riskFilter]);

  const deptChartData = useMemo(
    () =>
      departmentComparison.map((dept) => ({
        code: dept.code,
        name: dept.name,
        decent_work_score: Number(Number(dept.decent_work_score || 0).toFixed(1)),
        avg_workload_risk_score: Number(Number(dept.avg_workload_risk_score || 0).toFixed(1)),
      })),
    [departmentComparison]
  );

  const hasActiveFilters = Boolean(
    departmentFilter || periodMonth || search.trim() || riskFilter !== ALL_VALUE
  );

  const resetFilters = useCallback(() => {
    setDepartmentFilter('');
    setPeriodMonth('');
    setSearch('');
    setRiskFilter(ALL_VALUE);
  }, []);

  const resolveContextualRoute = useCallback(
    (managerRoute) => {
      if (user?.role === 'admin' && managerRoute?.startsWith('/manager/')) {
        return managerRoute.replace('/manager/', '/admin/');
      }
      return managerRoute || `${routePrefix}/workload-risk`;
    },
    [routePrefix, user?.role]
  );

  const pendingIssuesTotal =
    (kpi.open_issues_count ?? 0) + (kpi.in_progress_issues_count ?? 0);

  const heroMetrics = useMemo(
    () => [
      {
        key: 'workload-risk',
        label: 'Workload Risk Tim',
        value: formatScore(kpi.avg_workload_risk_score || 0, '0.0', 1),
        unit: '/ 100',
        icon: Activity,
        status: kpi.workload_risk_category || 'low',
        onClick: () => setProvenanceMetric('workload-risk'),
      },
      {
        key: 'high-risk',
        label: 'Risiko Tinggi',
        value: kpi.high_risk_employees_count ?? 0,
        unit: 'pegawai',
        icon: ShieldAlert,
        hint: `Sedang ${kpi.medium_risk_employees_count ?? 0} · Override ${
          kpi.overridden_employees_count ?? 0
        }`,
      },
      {
        key: 'decent-work',
        label: 'Decent Work Score',
        value: formatScore(kpi.decent_work_score || 0, '0.0', 1),
        unit: '/ 100',
        icon: ShieldCheck,
        status: kpi.decent_work_category || 'needs_attention',
        onClick: () => setProvenanceMetric('decent-work'),
      },
      {
        key: 'issues-deadlines',
        label: 'Isu & Tenggat',
        value: pendingIssuesTotal,
        unit: 'aktif',
        icon: MessageSquareWarning,
        hint: `${kpi.open_issues_count ?? 0} menunggu · ${
          kpi.urgent_assignments_count ?? 0
        } tugas ≤7h`,
      },
    ],
    [kpi, pendingIssuesTotal]
  );

  return {
    loading,
    errorMsg,
    dashboard,
    departments,
    kpi,
    dimensions,
    decentWorkMeta,
    workloadBreakdown,
    activeScopeLabel,
    departmentComparison,
    filteredEmployeePriorities,
    deptChartData,
    issuesSummary,
    surveySummary,
    priorityHighlights,
    activeFiltersMeta,
    heroMetrics,
    departmentFilter,
    setDepartmentFilter,
    periodMonth,
    setPeriodMonth,
    search,
    setSearch,
    riskFilter,
    setRiskFilter,
    deptView,
    setDeptView,
    selectedEmployee,
    setSelectedEmployee,
    donutMetric,
    setDonutMetric,
    provenanceMetric,
    setProvenanceMetric,
    hasActiveFilters,
    resetFilters,
    resolveContextualRoute,
    loadDashboard,
  };
}
