import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import {
  markWorkspaceMutated,
  useRouteIsActive,
} from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { toISODateLocal } from '@/lib/format';
import { extractApiError } from '@/services/api';
import { improvementActionService } from '@/services/improvementActionService';
import { recommendationService } from '@/services/recommendationService';

export function useRecommendationsData({ initialTab = 'recommendations' }) {
  const location = useLocation();
  const isRouteActive = useRouteIsActive();
  const routePrefix = location.pathname.startsWith('/admin') ? '/admin' : '/manager';
  const defaultPeriod = useMemo(() => toISODateLocal().slice(0, 7), []);
  const [activeTab, setActiveTab] = useState(() =>
    location.pathname.endsWith('/improvement-actions') ? 'actions' : initialTab
  );

  useEffect(() => {
    if (!isRouteActive) return;
    setActiveTab(
      location.pathname.endsWith('/improvement-actions')
        ? 'actions'
        : 'recommendations'
    );
  }, [isRouteActive, location.pathname]);

  // Recommendations state (FR-20)
  const [recLoading, setRecLoading] = useState(true);
  const [recGenerating, setRecGenerating] = useState(false);
  const [recError, setRecError] = useState('');
  const [recPayload, setRecPayload] = useState(null);
  const [recPeriod, setRecPeriod] = useState(defaultPeriod);
  const [recDepartmentId, setRecDepartmentId] = useState('');
  const [recTrigger, setRecTrigger] = useState('');
  const [recPriority, setRecPriority] = useState('');
  const [recAdopted, setRecAdopted] = useState('');
  const [recSearch, setRecSearch] = useState('');

  // Improvement Actions state (FR-21 & NFR-08)
  const [actLoading, setActLoading] = useState(true);
  const [actError, setActError] = useState('');
  const [actPayload, setActPayload] = useState(null);
  const [actionsViewMode, setActionsViewMode] = useState('list');
  const [actDepartmentId, setActDepartmentId] = useState('');
  const [actStatus, setActStatus] = useState('');
  const [actPicId, setActPicId] = useState('');
  const [actSearch, setActSearch] = useState('');

  const loadRecommendations = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setRecLoading(true);
      setRecError('');
    }
    try {
      const data = await recommendationService.getRecommendations({
        period: recPeriod,
        department_id: recDepartmentId,
        trigger_source: recTrigger,
        priority: recPriority,
        is_adopted: recAdopted,
        search: recSearch,
      });
      setRecPayload(data);
    } catch (err) {
      if (!silent) {
        setRecError(extractApiError(err, 'Gagal memuat daftar rekomendasi tindakan.').message);
      }
    } finally {
      if (!silent) {
        setRecLoading(false);
      }
    }
  }, [recPeriod, recDepartmentId, recTrigger, recPriority, recAdopted, recSearch]);

  const loadActions = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setActLoading(true);
      setActError('');
    }
    try {
      const data = await improvementActionService.getImprovementActions({
        department_id: actDepartmentId,
        status: actStatus,
        pic_employee_id: actPicId,
        search: actSearch,
      });
      setActPayload(data);
    } catch (err) {
      if (!silent) {
        setActError(extractApiError(err, 'Gagal memuat rencana tindak lanjut perbaikan.').message);
      }
    } finally {
      if (!silent) {
        setActLoading(false);
      }
    }
  }, [actDepartmentId, actStatus, actPicId, actSearch]);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  useEffect(() => {
    loadActions();
  }, [loadActions]);

  useRefetchOnFocus(() => loadRecommendations({ silent: true }), {
    scope: 'recommendations',
  });
  useRefetchOnFocus(() => loadActions({ silent: true }), {
    scope: 'improvement-actions',
  });

  const handleGenerateRecommendations = useCallback(async () => {
    setRecGenerating(true);
    try {
      const res = await recommendationService.generateRecommendations({
        period: recPeriod || defaultPeriod,
        department_id: recDepartmentId ? Number(recDepartmentId) : undefined,
      });
      if (res?.data) {
        setRecPayload(res.data);
      }
      markWorkspaceMutated('recommendations');
      const created = res?.data?.generated_count ?? 0;
      const updated = res?.data?.updated_count ?? 0;
      toast.success(
        `Evaluasi aturan selesai: ${created} rekomendasi baru, ${updated} diperbarui.`
      );
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal menjalankan mesin rekomendasi tindakan.').message);
    } finally {
      setRecGenerating(false);
    }
  }, [defaultPeriod, recDepartmentId, recPeriod]);

  const resetRecFilters = useCallback(() => {
    setRecPeriod(defaultPeriod);
    setRecDepartmentId('');
    setRecTrigger('');
    setRecPriority('');
    setRecAdopted('');
    setRecSearch('');
  }, [defaultPeriod]);

  const resetActFilters = useCallback(() => {
    setActDepartmentId('');
    setActStatus('');
    setActPicId('');
    setActSearch('');
  }, []);

  const recommendations = useMemo(() => recPayload?.recommendations || [], [recPayload]);
  const recSummary = useMemo(() => recPayload?.summary || {}, [recPayload]);
  const actions = useMemo(() => actPayload?.improvement_actions || [], [actPayload]);
  const actSummary = useMemo(() => actPayload?.summary || {}, [actPayload]);
  const departments = useMemo(
    () => actPayload?.departments || recPayload?.departments || [],
    [actPayload, recPayload]
  );
  const employees = useMemo(() => actPayload?.employees || [], [actPayload]);

  const hasRecFilters =
    Boolean(recDepartmentId) ||
    Boolean(recTrigger) ||
    Boolean(recPriority) ||
    Boolean(recAdopted) ||
    Boolean(recSearch) ||
    recPeriod !== defaultPeriod;

  const hasActFilters =
    Boolean(actDepartmentId) || Boolean(actStatus) || Boolean(actPicId) || Boolean(actSearch);

  const initialKpiLoading = recLoading && !recPayload && actLoading && !actPayload;

  return {
    routePrefix,
    activeTab,
    initialKpiLoading,
    actPayload,
    setActPayload,
    recommendations,
    recSummary,
    recLoading,
    recGenerating,
    recError,
    recPeriod,
    setRecPeriod,
    recDepartmentId,
    setRecDepartmentId,
    recTrigger,
    setRecTrigger,
    recPriority,
    setRecPriority,
    recAdopted,
    setRecAdopted,
    recSearch,
    setRecSearch,
    hasRecFilters,
    resetRecFilters,
    loadRecommendations,
    handleGenerateRecommendations,
    actions,
    actSummary,
    actLoading,
    actError,
    actionsViewMode,
    setActionsViewMode,
    actDepartmentId,
    setActDepartmentId,
    actStatus,
    setActStatus,
    actPicId,
    setActPicId,
    actSearch,
    setActSearch,
    hasActFilters,
    resetActFilters,
    loadActions,
    departments,
    employees,
  };
}
