import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/context/AuthContext';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { toApiDate, toISODateLocal } from '@/lib/format';
import { extractApiError } from '@/services/api';
import { safetyIncidentService } from '@/services/safetyIncidentService';
import { ConfirmDialog } from '@/components/workbalance';
import { buildSafetyIncidentColumns } from '@/features/safetyIncidents/safetyIncidentColumns';
import { SafetyIncidentDetailSheet } from '@/features/safetyIncidents/SafetyIncidentDetailSheet';
import { SafetyIncidentFormSheet } from '@/features/safetyIncidents/SafetyIncidentFormSheet';
import { SafetyIncidentKpiRow } from '@/features/safetyIncidents/SafetyIncidentKpiRow';
import {
  DEFAULT_SUMMARY,
  emptyIncidentForm,
  getIncidentStatusMeta,
} from '@/features/safetyIncidents/safetyIncidentMeta';
import { SafetyIncidentsTableSection } from '@/features/safetyIncidents/SafetyIncidentsTableSection';
import { SafetyMitigationSheet } from '@/features/safetyIncidents/SafetyMitigationSheet';

export default function SafetyIncidentsPage() {
  const { user } = useAuth();
  const isEmployee = user?.role === 'employee';
  const canHandle = user?.role === 'admin' || user?.role === 'manager';
  const defaultDepartmentId = user?.employee?.department_id || '';

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [incidents, setIncidents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [summary, setSummary] = useState(DEFAULT_SUMMARY);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');

  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [detailIncident, setDetailIncident] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [formSheetOpen, setFormSheetOpen] = useState(false);
  const [editingIncident, setEditingIncident] = useState(null);
  const [incidentForm, setIncidentForm] = useState(() =>
    emptyIncidentForm(defaultDepartmentId)
  );
  const [formError, setFormError] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);

  const [mitigationSheetOpen, setMitigationSheetOpen] = useState(false);
  const [mitigationIncident, setMitigationIncident] = useState(null);
  const [mitigationForm, setMitigationForm] = useState({
    status: 'investigating',
    severity: 'minor',
  });
  const [mitigationError, setMitigationError] = useState('');
  const [mitigationSubmitting, setMitigationSubmitting] = useState(false);

  const [deletingIncident, setDeletingIncident] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadAllData = useCallback(
    async (options) => {
      const silent = Boolean(options?.silent);
      if (!silent) {
        setLoading(true);
        setErrorMsg('');
      }

      try {
        const data = await safetyIncidentService.getSafetyIncidents({
          search: search.trim(),
          status: statusFilter,
          severity: severityFilter,
          department_id: departmentFilter,
        });

        setIncidents(data?.incidents || []);
        setDepartments(data?.departments || []);
        setSummary(data?.summary || DEFAULT_SUMMARY);
      } catch (err) {
        if (!silent) {
          setErrorMsg(
            extractApiError(err, 'Gagal memuat data laporan insiden K3.').message
          );
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [search, statusFilter, severityFilter, departmentFilter]
  );

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useRefetchOnFocus(() => loadAllData({ silent: true }));

  const hasActiveFilters = useMemo(
    () => Boolean(search.trim() || statusFilter || severityFilter || departmentFilter),
    [search, statusFilter, severityFilter, departmentFilter]
  );

  const resetFilters = useCallback(() => {
    setSearch('');
    setStatusFilter('');
    setSeverityFilter('');
    setDepartmentFilter('');
  }, []);

  const openDetailSheet = useCallback(async (incident) => {
    setDetailIncident(incident);
    setDetailSheetOpen(true);
    setDetailLoading(true);

    try {
      const detail = await safetyIncidentService.getSafetyIncident(incident.id);
      if (detail) {
        setDetailIncident(detail);
      }
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal memuat detail insiden K3.').message);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const openCreateSheet = useCallback(() => {
    setEditingIncident(null);
    setIncidentForm(emptyIncidentForm(defaultDepartmentId));
    setFormError('');
    setFormSheetOpen(true);
  }, [defaultDepartmentId]);

  const openEditSheet = useCallback((incident) => {
    setEditingIncident(incident);
    setIncidentForm({
      incident_date: toApiDate(incident.incident_date) || toISODateLocal(),
      location: incident.location || '',
      severity: incident.severity || 'minor',
      department_id: incident.department_id ? String(incident.department_id) : '',
      description: incident.description || '',
    });
    setFormError('');
    setFormSheetOpen(true);
  }, []);

  const handleIncidentSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const apiDate = toApiDate(incidentForm.incident_date);
    if (!apiDate) {
      setFormError('Tanggal kejadian insiden K3 wajib dipilih.');
      return;
    }

    if (incidentForm.location.trim().length < 3) {
      setFormError('Lokasi kejadian minimal 3 karakter.');
      return;
    }

    if (incidentForm.description.trim().length < 10) {
      setFormError('Deskripsi kronologi minimal 10 karakter agar mudah ditindaklanjuti.');
      return;
    }

    setFormSubmitting(true);

    const payload = {
      incident_date: apiDate,
      location: incidentForm.location.trim(),
      severity: incidentForm.severity,
      description: incidentForm.description.trim(),
    };

    if (incidentForm.department_id) {
      payload.department_id = Number(incidentForm.department_id);
    }

    try {
      if (editingIncident) {
        const res = await safetyIncidentService.updateSafetyIncident(
          editingIncident.id,
          payload
        );
        toast.success(res.message || 'Laporan insiden K3 berhasil diperbarui.');
      } else {
        const res = await safetyIncidentService.createSafetyIncident(payload);
        toast.success(res.message || 'Laporan insiden K3 berhasil dikirim.');
      }
      setFormSheetOpen(false);
      markWorkspaceMutated('safety-incidents');
      await loadAllData({ silent: true });
    } catch (err) {
      setFormError(
        extractApiError(err, 'Gagal menyimpan laporan insiden K3.').message
      );
    } finally {
      setFormSubmitting(false);
    }
  };

  const openMitigationSheet = useCallback((incident) => {
    setMitigationIncident(incident);
    setMitigationForm({
      status:
        incident.status === 'reported'
          ? 'investigating'
          : incident.status || 'investigating',
      severity: incident.severity || 'minor',
    });
    setMitigationError('');
    setMitigationSheetOpen(true);
  }, []);

  const handleMitigationSubmit = async (e) => {
    e.preventDefault();
    if (!mitigationIncident) return;

    setMitigationSubmitting(true);
    setMitigationError('');

    try {
      const res = await safetyIncidentService.updateSafetyIncident(
        mitigationIncident.id,
        {
          status: mitigationForm.status,
          severity: mitigationForm.severity,
        }
      );
      toast.success(res.message || 'Status penanganan insiden K3 berhasil diperbarui.');
      setMitigationSheetOpen(false);
      markWorkspaceMutated('safety-incidents');
      await loadAllData({ silent: true });
    } catch (err) {
      setMitigationError(
        extractApiError(err, 'Gagal memperbarui status penanganan insiden K3.').message
      );
    } finally {
      setMitigationSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingIncident) return;
    setDeleteLoading(true);

    try {
      const targetId = deletingIncident.id;
      const res = await safetyIncidentService.deleteSafetyIncident(targetId);
      toast.success(res.message || 'Laporan insiden K3 berhasil dihapus.');
      setDeletingIncident(null);
      if (detailIncident?.id === targetId) {
        setDetailSheetOpen(false);
        setDetailIncident(null);
      }
      markWorkspaceMutated('safety-incidents');
      await loadAllData({ silent: true });
    } catch (err) {
      toast.error(
        extractApiError(err, 'Laporan insiden K3 tidak dapat dihapus.').message
      );
      setDeletingIncident(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const columns = useMemo(
    () =>
      buildSafetyIncidentColumns({
        isEmployee,
        canHandle,
        openEditSheet,
        openMitigationSheet,
        onDeleteIncident: setDeletingIncident,
      }),
    [isEmployee, canHandle, openEditSheet, openMitigationSheet]
  );

  return (
    <AppShell
      title={isEmployee ? 'Laporan Insiden K3 Saya' : 'Insiden Keselamatan Kerja (K3)'}
      breadcrumb="Kesejahteraan"
    >
      <div className="flex flex-col gap-6">
        <SafetyIncidentKpiRow loading={loading} summary={summary} />

        <SafetyIncidentsTableSection
          isEmployee={isEmployee}
          columns={columns}
          incidents={incidents}
          departments={departments}
          loading={loading}
          errorMsg={errorMsg}
          onRetry={loadAllData}
          search={search}
          onSearchChange={setSearch}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          severityFilter={severityFilter}
          onSeverityFilterChange={setSeverityFilter}
          departmentFilter={departmentFilter}
          onDepartmentFilterChange={setDepartmentFilter}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={resetFilters}
          onRowClick={openDetailSheet}
          onCreateClick={openCreateSheet}
        />
      </div>

      <SafetyIncidentDetailSheet
        open={detailSheetOpen}
        onOpenChange={setDetailSheetOpen}
        detailIncident={detailIncident}
        detailLoading={detailLoading}
        canHandle={canHandle}
        isEmployee={isEmployee}
        onMitigate={openMitigationSheet}
        onEdit={openEditSheet}
      />

      <SafetyIncidentFormSheet
        open={formSheetOpen}
        onOpenChange={setFormSheetOpen}
        editingIncident={editingIncident}
        incidentForm={incidentForm}
        setIncidentForm={setIncidentForm}
        departments={departments}
        formError={formError}
        formSubmitting={formSubmitting}
        onSubmit={handleIncidentSubmit}
      />

      {canHandle && (
        <SafetyMitigationSheet
          open={mitigationSheetOpen}
          onOpenChange={setMitigationSheetOpen}
          mitigationIncident={mitigationIncident}
          mitigationForm={mitigationForm}
          setMitigationForm={setMitigationForm}
          mitigationError={mitigationError}
          mitigationSubmitting={mitigationSubmitting}
          onSubmit={handleMitigationSubmit}
        />
      )}

      <ConfirmDialog
        open={Boolean(deletingIncident)}
        onOpenChange={(open) => {
          if (!open) setDeletingIncident(null);
        }}
        title="Hapus Laporan Insiden K3?"
        description={
          deletingIncident ? (
            <>
              Laporan insiden K3 di{' '}
              <span className="font-semibold text-foreground">
                {deletingIncident.location}
              </span>{' '}
              akan dihapus.
              {deletingIncident.status !== 'reported' && (
                <span className="mt-2 block text-xs text-danger">
                  Perhatian: Laporan ini sudah berstatus{' '}
                  {getIncidentStatusMeta(deletingIncident.status).label}. Penghapusan akan
                  ditolak sistem untuk menjaga jejak audit K3.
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
