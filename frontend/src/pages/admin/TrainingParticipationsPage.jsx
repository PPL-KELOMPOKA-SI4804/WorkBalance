import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import AppShell from '@/components/AppShell';
import { ConfirmDialog } from '@/components/workbalance';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { toApiDate, toISODateLocal } from '@/lib/format';
import { extractApiError } from '@/services/api';
import { departmentService } from '@/services/departmentService';
import { employeeService } from '@/services/employeeService';
import { trainingParticipationService } from '@/services/trainingParticipationService';
import { trainingService } from '@/services/trainingService';
import { buildParticipationColumns } from '@/features/trainings/participationColumns';
import { ParticipationDetailSheet } from '@/features/trainings/ParticipationDetailSheet';
import { ParticipationFormSheet } from '@/features/trainings/ParticipationFormSheet';
import { ParticipationKpiRow } from '@/features/trainings/ParticipationKpiRow';
import { ParticipationTable } from '@/features/trainings/ParticipationTable';
import {
  DEFAULT_PARTICIPATION_SUMMARY,
  emptyParticipationForm,
} from '@/features/trainings/trainingUtils';

export default function TrainingParticipationsPage({ readOnly = false }) {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [participations, setParticipations] = useState([]);
  const [summary, setSummary] = useState(DEFAULT_PARTICIPATION_SUMMARY);

  const [trainings, setTrainings] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [trainingFilter, setTrainingFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');

  // Detail Sheet State
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedParticipation, setSelectedParticipation] = useState(null);

  // Create / Edit Sheet State
  const [formSheetOpen, setFormSheetOpen] = useState(false);
  const [editingParticipation, setEditingParticipation] = useState(null);
  const [form, setForm] = useState(() => emptyParticipationForm([], []));
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Delete Dialog State
  const [deletingParticipation, setDeletingParticipation] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadAllData = useCallback(async (options) => {
    const silent = Boolean(options?.silent);
    if (!silent) {
      setLoading(true);
      setErrorMsg('');
    }

    try {
      const [partRes, trainingsRes, empRes, deptRes] = await Promise.all([
        trainingParticipationService.getTrainingParticipations({
          search: search.trim(),
          status: statusFilter,
          training_id: !readOnly ? trainingFilter : '',
          department_id: !readOnly ? departmentFilter : '',
        }),
        !readOnly ? trainingService.getTrainings() : Promise.resolve(null),
        !readOnly ? employeeService.getEmployees({ status: 'active' }) : Promise.resolve(null),
        !readOnly ? departmentService.getDepartments() : Promise.resolve(null),
      ]);

      setParticipations(partRes?.participations || []);
      setSummary(partRes?.summary || DEFAULT_PARTICIPATION_SUMMARY);

      if (!readOnly) {
        setTrainings(trainingsRes?.trainings || []);
        setEmployees(empRes?.employees || []);
        setDepartments(deptRes || []);
      }
    } catch (err) {
      if (!silent) {
        setErrorMsg(
          extractApiError(err, 'Gagal memuat data keikutsertaan pelatihan.').message
        );
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [search, statusFilter, trainingFilter, departmentFilter, readOnly]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useRefetchOnFocus(() => loadAllData({ silent: true }));

  const hasActiveFilters = useMemo(
    () => Boolean(search.trim() || statusFilter || trainingFilter || departmentFilter),
    [search, statusFilter, trainingFilter, departmentFilter]
  );

  const resetFilters = useCallback(() => {
    setSearch('');
    setStatusFilter('');
    setTrainingFilter('');
    setDepartmentFilter('');
  }, []);

  const trainingOptions = useMemo(() => {
    if (
      editingParticipation?.training &&
      !trainings.some((t) => String(t.id) === String(editingParticipation.training_id))
    ) {
      return [editingParticipation.training, ...trainings];
    }
    return trainings;
  }, [trainings, editingParticipation]);

  const employeeOptions = useMemo(() => {
    if (
      editingParticipation?.employee &&
      !employees.some((e) => String(e.id) === String(editingParticipation.employee_id))
    ) {
      return [editingParticipation.employee, ...employees];
    }
    return employees;
  }, [employees, editingParticipation]);

  const openDetailSheet = useCallback(async (item) => {
    setSelectedParticipation(item);
    setDetailSheetOpen(true);
    setDetailLoading(true);

    try {
      const detail = await trainingParticipationService.getTrainingParticipation(item.id);
      setSelectedParticipation(detail);
    } catch (err) {
      toast.error(
        extractApiError(err, 'Gagal memuat detail keikutsertaan pelatihan.').message
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const openCreateSheet = useCallback(() => {
    setEditingParticipation(null);
    setForm(emptyParticipationForm(trainings, employees));
    setFormError('');
    setFormSheetOpen(true);
  }, [trainings, employees]);

  const openEditSheet = useCallback((item) => {
    setEditingParticipation(item);
    setForm({
      training_id: String(item.training_id || ''),
      employee_id: String(item.employee_id || ''),
      status: item.status || 'enrolled',
      completion_date: item.completion_date
        ? toApiDate(item.completion_date)
        : toISODateLocal(),
    });
    setFormError('');
    setFormSheetOpen(true);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.training_id) {
      setFormError('Program pelatihan wajib dipilih.');
      return;
    }
    if (!form.employee_id) {
      setFormError('Pegawai peserta wajib dipilih.');
      return;
    }

    const normalizedCompletionDate =
      form.status === 'completed' ? toApiDate(form.completion_date) : null;

    if (form.status === 'completed' && !normalizedCompletionDate) {
      setFormError('Tanggal kelulusan wajib diisi untuk peserta yang lulus.');
      return;
    }

    setSubmitting(true);

    const payload = {
      training_id: Number(form.training_id),
      employee_id: Number(form.employee_id),
      status: form.status,
      completion_date: normalizedCompletionDate,
    };

    try {
      if (editingParticipation) {
        const res = await trainingParticipationService.updateTrainingParticipation(
          editingParticipation.id,
          payload
        );
        toast.success(
          res.message || 'Status keikutsertaan pelatihan berhasil diperbarui.'
        );
      } else {
        const res = await trainingParticipationService.createTrainingParticipation(payload);
        toast.success(
          res.message || 'Pegawai berhasil didaftarkan ke program pelatihan.'
        );
      }
      setFormSheetOpen(false);
      markWorkspaceMutated('training-participations');
      await loadAllData({ silent: true });
    } catch (err) {
      setFormError(
        extractApiError(err, 'Gagal menyimpan data keikutsertaan pelatihan.').message
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingParticipation) return;
    setDeleteLoading(true);

    try {
      const res = await trainingParticipationService.deleteTrainingParticipation(
        deletingParticipation.id
      );
      toast.success(res.message || 'Data keikutsertaan pelatihan berhasil dihapus.');
      setDeletingParticipation(null);
      markWorkspaceMutated('training-participations');
      await loadAllData({ silent: true });
    } catch (err) {
      toast.error(
        extractApiError(err, 'Data keikutsertaan pelatihan tidak dapat dihapus.').message
      );
      setDeletingParticipation(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const columns = useMemo(
    () =>
      buildParticipationColumns({
        readOnly,
        onEdit: openEditSheet,
        onDelete: setDeletingParticipation,
      }),
    [readOnly, openEditSheet]
  );

  return (
    <AppShell
      title={readOnly ? 'Pelatihan Saya' : 'Partisipasi Pelatihan'}
      breadcrumb={readOnly ? 'Ruang Kerja' : 'Kesejahteraan'}
    >
      <div className="flex flex-col gap-6">
        <ParticipationKpiRow
          loading={loading}
          summary={summary}
          readOnly={readOnly}
        />

        <ParticipationTable
          readOnly={readOnly}
          columns={columns}
          data={participations}
          loading={loading}
          error={errorMsg}
          onRetry={loadAllData}
          search={search}
          onSearchChange={setSearch}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          trainingFilter={trainingFilter}
          onTrainingFilterChange={setTrainingFilter}
          departmentFilter={departmentFilter}
          onDepartmentFilterChange={setDepartmentFilter}
          trainings={trainings}
          departments={departments}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={resetFilters}
          onRowClick={openDetailSheet}
          onCreate={openCreateSheet}
        />
      </div>

      <ParticipationDetailSheet
        open={detailSheetOpen}
        onOpenChange={setDetailSheetOpen}
        participation={selectedParticipation}
        loading={detailLoading}
        readOnly={readOnly}
        onEdit={openEditSheet}
      />

      <ParticipationFormSheet
        open={formSheetOpen}
        onOpenChange={setFormSheetOpen}
        editingParticipation={editingParticipation}
        form={form}
        setForm={setForm}
        formError={formError}
        submitting={submitting}
        onSubmit={handleSubmit}
        trainingOptions={trainingOptions}
        employeeOptions={employeeOptions}
      />

      <ConfirmDialog
        open={Boolean(deletingParticipation)}
        onOpenChange={(open) => {
          if (!open) setDeletingParticipation(null);
        }}
        title="Hapus Data Partisipasi?"
        description={
          deletingParticipation ? (
            <>
              Pendaftaran{' '}
              <span className="font-semibold text-foreground">
                {deletingParticipation.employee?.full_name}
              </span>{' '}
              pada pelatihan{' '}
              <span className="font-semibold text-foreground">
                {deletingParticipation.training?.title}
              </span>{' '}
              akan dihapus.
              {deletingParticipation.status === 'completed' && (
                <span className="mt-2 block text-xs text-danger">
                  Perhatian: Peserta sudah berstatus Lulus (Completed). Penghapusan akan
                  ditolak sistem untuk menjaga riwayat kompetensi pegawai.
                </span>
              )}
            </>
          ) : undefined
        }
        confirmLabel={deleteLoading ? 'Memproses...' : 'Hapus'}
        loading={deleteLoading}
        onConfirm={handleConfirmDelete}
      />
    </AppShell>
  );
}
