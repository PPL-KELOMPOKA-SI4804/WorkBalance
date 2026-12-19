import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import AppShell from '@/components/AppShell';
import { ConfirmDialog } from '@/components/workbalance';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { toApiDate } from '@/lib/format';
import { extractApiError } from '@/services/api';
import { trainingService } from '@/services/trainingService';
import { TrainingCatalogTable } from '@/features/trainings/TrainingCatalogTable';
import { buildTrainingColumns } from '@/features/trainings/trainingColumns';
import { TrainingDetailSheet } from '@/features/trainings/TrainingDetailSheet';
import { TrainingFormSheet } from '@/features/trainings/TrainingFormSheet';
import { TrainingKpiRow } from '@/features/trainings/TrainingKpiRow';
import {
  DEFAULT_CATEGORY_SUGGESTIONS,
  DEFAULT_TRAINING_SUMMARY,
  emptyTrainingForm,
} from '@/features/trainings/trainingUtils';

export default function TrainingsPage() {
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [trainings, setTrainings] = useState([]);
  const [categories, setCategories] = useState([]);
  const [summary, setSummary] = useState(DEFAULT_TRAINING_SUMMARY);

  // Filters
  const [search, setSearch] = useState('');
  const [scheduleFilter, setScheduleFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  // Detail Slide-Over Sheet State
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedTraining, setSelectedTraining] = useState(null);

  // Create / Edit Slide-Over Sheet State
  const [formSheetOpen, setFormSheetOpen] = useState(false);
  const [editingTraining, setEditingTraining] = useState(null);
  const [form, setForm] = useState(emptyTrainingForm);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Delete Confirmation Dialog State
  const [deletingTraining, setDeletingTraining] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadAllData = useCallback(async (options) => {
    const silent = Boolean(options?.silent);
    if (!silent) {
      setLoading(true);
      setErrorMsg('');
    }

    try {
      const data = await trainingService.getTrainings({
        search: search.trim(),
        schedule_status: scheduleFilter,
        category: categoryFilter,
      });

      setTrainings(data?.trainings || []);
      setCategories(data?.categories || []);
      setSummary(data?.summary || DEFAULT_TRAINING_SUMMARY);
      setHasLoaded(true);
    } catch (err) {
      if (!silent) {
        setErrorMsg(extractApiError(err, 'Gagal memuat katalog pelatihan.').message);
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [search, scheduleFilter, categoryFilter]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useRefetchOnFocus(() => loadAllData({ silent: true }));

  const hasActiveFilters = useMemo(
    () => Boolean(search.trim() || scheduleFilter || categoryFilter),
    [search, scheduleFilter, categoryFilter]
  );

  const resetFilters = useCallback(() => {
    setSearch('');
    setScheduleFilter('');
    setCategoryFilter('');
  }, []);

  const categorySuggestions = useMemo(() => {
    const merged = new Set([...DEFAULT_CATEGORY_SUGGESTIONS, ...categories]);
    return Array.from(merged);
  }, [categories]);

  const openDetailSheet = useCallback(async (training) => {
    setSelectedTraining(training);
    setDetailSheetOpen(true);
    setDetailLoading(true);

    try {
      const detail = await trainingService.getTraining(training.id);
      setSelectedTraining(detail);
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal memuat detail program pelatihan.').message);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const openCreateSheet = useCallback(() => {
    setEditingTraining(null);
    setForm(emptyTrainingForm());
    setFormError('');
    setFormSheetOpen(true);
  }, []);

  const openEditSheet = useCallback((training) => {
    setEditingTraining(training);
    setForm({
      title: training.title || '',
      category: training.category || '',
      provider: training.provider || '',
      duration_hours: String(Number(training.duration_hours || 1)),
      start_date: toApiDate(training.start_date),
      end_date: toApiDate(training.end_date),
    });
    setFormError('');
    setFormSheetOpen(true);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const startDate = toApiDate(form.start_date);
    const endDate = toApiDate(form.end_date);

    if (!startDate || !endDate) {
      setFormError('Tanggal mulai dan tanggal selesai wajib dipilih.');
      return;
    }

    if (endDate < startDate) {
      setFormError('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
      return;
    }

    setSubmitting(true);

    const payload = {
      title: form.title.trim(),
      category: form.category.trim(),
      provider: form.provider.trim(),
      duration_hours: Number(form.duration_hours),
      start_date: startDate,
      end_date: endDate,
    };

    try {
      if (editingTraining) {
        const res = await trainingService.updateTraining(editingTraining.id, payload);
        toast.success(res.message || 'Program pelatihan berhasil diperbarui.');
      } else {
        const res = await trainingService.createTraining(payload);
        toast.success(res.message || 'Program pelatihan berhasil ditambahkan.');
      }
      setFormSheetOpen(false);
      markWorkspaceMutated('trainings');
      await loadAllData({ silent: true });
    } catch (err) {
      setFormError(extractApiError(err, 'Gagal menyimpan program pelatihan.').message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTraining) return;
    setDeleteLoading(true);

    try {
      const targetId = deletingTraining.id;
      const res = await trainingService.deleteTraining(targetId);
      toast.success(res.message || 'Program pelatihan berhasil dihapus.');
      setDeletingTraining(null);
      if (selectedTraining?.id === targetId) {
        setDetailSheetOpen(false);
        setSelectedTraining(null);
      }
      markWorkspaceMutated('trainings');
      await loadAllData({ silent: true });
    } catch (err) {
      toast.error(extractApiError(err, 'Program pelatihan tidak dapat dihapus.').message);
      setDeletingTraining(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const columns = useMemo(
    () =>
      buildTrainingColumns({
        onEdit: openEditSheet,
        onDelete: setDeletingTraining,
      }),
    [openEditSheet]
  );

  return (
    <AppShell title="Katalog Pelatihan" breadcrumb="Kesejahteraan">
      <div className="flex flex-col gap-6">
        <TrainingKpiRow
          loading={loading}
          hasLoaded={hasLoaded}
          summary={summary}
          categoriesCount={categories.length}
        />

        <TrainingCatalogTable
          columns={columns}
          data={trainings}
          loading={loading}
          error={errorMsg}
          onRetry={loadAllData}
          search={search}
          onSearchChange={setSearch}
          scheduleFilter={scheduleFilter}
          onScheduleFilterChange={setScheduleFilter}
          categoryFilter={categoryFilter}
          onCategoryFilterChange={setCategoryFilter}
          categories={categories}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={resetFilters}
          onRowClick={openDetailSheet}
          onCreate={openCreateSheet}
        />
      </div>

      <TrainingDetailSheet
        open={detailSheetOpen}
        onOpenChange={setDetailSheetOpen}
        training={selectedTraining}
        loading={detailLoading}
        onEdit={openEditSheet}
      />

      <TrainingFormSheet
        open={formSheetOpen}
        onOpenChange={setFormSheetOpen}
        editingTraining={editingTraining}
        form={form}
        setForm={setForm}
        formError={formError}
        submitting={submitting}
        onSubmit={handleSubmit}
        categorySuggestions={categorySuggestions}
      />

      <ConfirmDialog
        open={Boolean(deletingTraining)}
        onOpenChange={(open) => {
          if (!open && !deleteLoading) setDeletingTraining(null);
        }}
        title="Hapus Program Pelatihan?"
        description={
          deletingTraining ? (
            <>
              Program pelatihan{' '}
              <span className="font-semibold text-foreground">{deletingTraining.title}</span>{' '}
              akan dihapus dari katalog.
              {Number(deletingTraining.participations_count || 0) > 0 && (
                <span className="mt-2.5 block rounded-[6px] border border-warning-border bg-warning-subtle px-3.5 py-2.5 text-xs text-warning tabular-nums">
                  Perhatian: Program ini masih memiliki {deletingTraining.participations_count}{' '}
                  peserta terdaftar. Penghapusan akan ditolak sistem untuk menjaga integritas data.
                </span>
              )}
            </>
          ) : undefined
        }
        confirmLabel="Hapus"
        variant="destructive"
        loading={deleteLoading}
        onConfirm={handleConfirmDelete}
      />
    </AppShell>
  );
}
