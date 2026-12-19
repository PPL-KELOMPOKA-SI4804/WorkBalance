import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/context/AuthContext';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { formatMonth, toApiMonth } from '@/lib/format';
import { extractApiError } from '@/services/api';
import { surveyService } from '@/services/surveyService';
import { ConfirmDialog } from '@/components/workbalance';
import { Nfr02PrivacyCue } from '@/features/surveys/Nfr02PrivacyCue';
import { SurveyAggregateSheet } from '@/features/surveys/SurveyAggregateSheet';
import { buildSurveyColumns } from '@/features/surveys/surveyColumns';
import { SurveyFormSheet } from '@/features/surveys/SurveyFormSheet';
import { SurveyKpiRow } from '@/features/surveys/SurveyKpiRow';
import { emptyResponseForm, emptySurveyForm } from '@/features/surveys/surveyMeta';
import { SurveyResponseSheet } from '@/features/surveys/SurveyResponseSheet';
import { SurveysTableSection } from '@/features/surveys/SurveysTableSection';

export default function SurveysPage() {
  const { user } = useAuth();
  const isEmployee = user?.role === 'employee';
  const canManage = user?.role === 'admin' || user?.role === 'manager';

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [surveys, setSurveys] = useState([]);
  const [summary, setSummary] = useState({});

  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('');

  const [aggregateSheetOpen, setAggregateSheetOpen] = useState(false);
  const [selectedSurvey, setSelectedSurvey] = useState(null);

  const [surveySheetOpen, setSurveySheetOpen] = useState(false);
  const [editingSurvey, setEditingSurvey] = useState(null);
  const [surveyForm, setSurveyForm] = useState(emptySurveyForm);
  const [surveyFormError, setSurveyFormError] = useState('');
  const [surveySubmitting, setSurveySubmitting] = useState(false);

  const [deletingSurvey, setDeletingSurvey] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [responseSheetOpen, setResponseSheetOpen] = useState(false);
  const [respondingSurvey, setRespondingSurvey] = useState(null);
  const [responseForm, setResponseForm] = useState(emptyResponseForm);
  const [responseFormError, setResponseFormError] = useState('');
  const [responseSubmitting, setResponseSubmitting] = useState(false);

  const loadAllData = useCallback(
    async (options) => {
      const silent = Boolean(options?.silent);
      if (!silent) {
        setLoading(true);
        setErrorMsg('');
      }

      try {
        const data = await surveyService.getSurveys({
          search: search.trim(),
          is_active: activeFilter,
        });

        setSurveys(data?.surveys || []);
        setSummary(data?.summary || {});
      } catch (err) {
        if (!silent) {
          setErrorMsg(
            extractApiError(err, 'Gagal memuat data survei kondisi kerja.').message
          );
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [search, activeFilter]
  );

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useRefetchOnFocus(() => loadAllData({ silent: true }));

  const hasActiveFilters = useMemo(
    () => Boolean(search.trim() || activeFilter),
    [search, activeFilter]
  );

  const resetFilters = useCallback(() => {
    setSearch('');
    setActiveFilter('');
  }, []);

  const openCreateSurveySheet = useCallback(() => {
    setEditingSurvey(null);
    setSurveyForm(emptySurveyForm());
    setSurveyFormError('');
    setSurveySheetOpen(true);
  }, []);

  const openEditSurveySheet = useCallback((survey) => {
    setEditingSurvey(survey);
    setSurveyForm({
      title: survey.title || '',
      period_month: toApiMonth(survey.period_month) || '',
      description: survey.description || '',
      is_active: Boolean(survey.is_active),
    });
    setSurveyFormError('');
    setSurveySheetOpen(true);
  }, []);

  const openAggregateSheet = useCallback((survey) => {
    setSelectedSurvey(survey);
    setAggregateSheetOpen(true);
  }, []);

  const handleSurveySubmit = async (e) => {
    e.preventDefault();
    setSurveyFormError('');

    const trimmedTitle = surveyForm.title.trim();
    const normalizedPeriod = toApiMonth(surveyForm.period_month);

    if (!trimmedTitle) {
      setSurveyFormError('Judul survei wajib diisi.');
      return;
    }
    if (!normalizedPeriod) {
      setSurveyFormError('Periode bulan wajib dipilih.');
      return;
    }

    setSurveySubmitting(true);

    const payload = {
      title: trimmedTitle,
      period_month: normalizedPeriod,
      description: surveyForm.description.trim() || null,
      is_active: Boolean(surveyForm.is_active),
    };

    try {
      if (editingSurvey) {
        const res = await surveyService.updateSurvey(editingSurvey.id, payload);
        toast.success(res.message || 'Survei kondisi kerja berhasil diperbarui.');
      } else {
        const res = await surveyService.createSurvey(payload);
        toast.success(res.message || 'Periode survei kondisi kerja berhasil dibuat.');
      }
      setSurveySheetOpen(false);
      markWorkspaceMutated('surveys');
      await loadAllData({ silent: true });
    } catch (err) {
      setSurveyFormError(
        extractApiError(err, 'Gagal menyimpan survei kondisi kerja.').message
      );
    } finally {
      setSurveySubmitting(false);
    }
  };

  const handleConfirmDeleteSurvey = async () => {
    if (!deletingSurvey) return;
    setDeleteLoading(true);

    try {
      const res = await surveyService.deleteSurvey(deletingSurvey.id);
      toast.success(res.message || 'Survei kondisi kerja berhasil dihapus.');
      setDeletingSurvey(null);
      markWorkspaceMutated('surveys');
      await loadAllData({ silent: true });
    } catch (err) {
      toast.error(extractApiError(err, 'Survei tidak dapat dihapus.').message);
      setDeletingSurvey(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const openResponseSheet = useCallback((survey) => {
    setRespondingSurvey(survey);
    if (survey.my_response) {
      setResponseForm({
        work_life_balance_score: Number(survey.my_response.work_life_balance_score || 4),
        workload_perception_score: Number(
          survey.my_response.workload_perception_score || 3
        ),
        comments: survey.my_response.comments || '',
      });
    } else {
      setResponseForm(emptyResponseForm());
    }
    setResponseFormError('');
    setResponseSheetOpen(true);
  }, []);

  const handleResponseSubmit = async (e) => {
    e.preventDefault();
    if (!respondingSurvey) return;

    setResponseSubmitting(true);
    setResponseFormError('');

    const payload = {
      work_life_balance_score: Number(responseForm.work_life_balance_score),
      workload_perception_score: Number(responseForm.workload_perception_score),
      comments: responseForm.comments.trim() || null,
    };

    try {
      if (respondingSurvey.my_response) {
        const res = await surveyService.updateResponse(respondingSurvey.id, payload);
        toast.success(res.message || 'Respons survei Anda berhasil diperbarui.');
      } else {
        const res = await surveyService.submitResponse(respondingSurvey.id, payload);
        toast.success(res.message || 'Respons survei Anda berhasil dikirim.');
      }
      setResponseSheetOpen(false);
      markWorkspaceMutated('surveys');
      await loadAllData({ silent: true });
    } catch (err) {
      setResponseFormError(
        extractApiError(err, 'Gagal mengirim respons survei.').message
      );
    } finally {
      setResponseSubmitting(false);
    }
  };

  const columns = useMemo(
    () =>
      buildSurveyColumns({
        isEmployee,
        openEditSurveySheet,
        openResponseSheet,
        onDeleteSurvey: setDeletingSurvey,
      }),
    [isEmployee, openEditSurveySheet, openResponseSheet]
  );

  return (
    <AppShell
      title="Survei Kondisi Kerja"
      breadcrumb={isEmployee ? 'Ruang Kerja' : 'Kesejahteraan'}
      actions={<Nfr02PrivacyCue isEmployee={isEmployee} compact />}
    >
      <div className="flex flex-col gap-6">
        <SurveyKpiRow loading={loading} isEmployee={isEmployee} summary={summary} />

        <SurveysTableSection
          columns={columns}
          surveys={surveys}
          loading={loading}
          errorMsg={errorMsg}
          onRetry={loadAllData}
          search={search}
          onSearchChange={setSearch}
          activeFilter={activeFilter}
          onActiveFilterChange={setActiveFilter}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={resetFilters}
          isEmployee={isEmployee}
          canManage={canManage}
          onRowClick={isEmployee ? openResponseSheet : openAggregateSheet}
          onCreateSurvey={openCreateSurveySheet}
        />
      </div>

      {!isEmployee && (
        <SurveyAggregateSheet
          open={aggregateSheetOpen}
          onOpenChange={setAggregateSheetOpen}
          selectedSurvey={selectedSurvey}
        />
      )}

      {canManage && (
        <SurveyFormSheet
          open={surveySheetOpen}
          onOpenChange={setSurveySheetOpen}
          editingSurvey={editingSurvey}
          surveyForm={surveyForm}
          setSurveyForm={setSurveyForm}
          surveyFormError={surveyFormError}
          surveySubmitting={surveySubmitting}
          onSubmit={handleSurveySubmit}
        />
      )}

      {canManage && (
        <ConfirmDialog
          open={Boolean(deletingSurvey)}
          onOpenChange={(open) => {
            if (!open) setDeletingSurvey(null);
          }}
          title="Hapus Periode Survei?"
          description={
            deletingSurvey ? (
              <>
                Survei{' '}
                <span className="font-semibold text-foreground">
                  {deletingSurvey.title}
                </span>{' '}
                (<span className="tabular-nums">{formatMonth(deletingSurvey.period_month)}</span>)
                akan dihapus.
                {Number(deletingSurvey.responses_count || 0) > 0 && (
                  <span className="mt-2 block text-xs text-danger">
                    Perhatian: Survei ini sudah memiliki{' '}
                    <span className="tabular-nums">{deletingSurvey.responses_count}</span> respons
                    pegawai. Penghapusan akan ditolak oleh sistem.
                  </span>
                )}
              </>
            ) : undefined
          }
          confirmLabel={deleteLoading ? 'Memproses...' : 'Hapus'}
          loading={deleteLoading}
          onConfirm={handleConfirmDeleteSurvey}
        />
      )}

      {isEmployee && (
        <SurveyResponseSheet
          open={responseSheetOpen}
          onOpenChange={setResponseSheetOpen}
          respondingSurvey={respondingSurvey}
          responseForm={responseForm}
          setResponseForm={setResponseForm}
          responseFormError={responseFormError}
          responseSubmitting={responseSubmitting}
          onSubmit={handleResponseSubmit}
        />
      )}
    </AppShell>
  );
}
