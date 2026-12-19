import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import AppShell from '@/components/AppShell';
import { ConfirmDialog } from '@/components/workbalance';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { extractApiError } from '@/services/api';
import { departmentService } from '@/services/departmentService';
import { employeeService } from '@/services/employeeService';
import { createDepartmentColumns } from '@/features/departments/departmentColumns';
import DepartmentDetailSheet from '@/features/departments/DepartmentDetailSheet';
import DepartmentFormSheet from '@/features/departments/DepartmentFormSheet';
import DepartmentKpiGrid from '@/features/departments/DepartmentKpiGrid';
import { emptyDepartmentForm } from '@/features/departments/departmentMeta';
import DepartmentsTableSection from '@/features/departments/DepartmentsTableSection';

export default function DepartmentsPage({ readOnly = false }) {
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [departments, setDepartments] = useState([]);
  const [allDepartments, setAllDepartments] = useState([]);
  const [activeEmployees, setActiveEmployees] = useState([]);

  // Filters
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [managerFilter, setManagerFilter] = useState('');

  // Detail Slide-Over Sheet State
  const [detailDepartment, setDetailDepartment] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  // Create/Edit Slide-Over Sheet State
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState(null);
  const [form, setForm] = useState(emptyDepartmentForm());
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Delete Confirmation Dialog State
  const [deletingDepartment, setDeletingDepartment] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadAllData = useCallback(async (options) => {
    const silent = Boolean(options?.silent);
    if (!silent) {
      setLoading(true);
      setErrorMsg('');
    }

    const hasFilters = Boolean(debouncedSearch.trim() || managerFilter);

    try {
      const [filteredDepts, unfilteredDepts, empRes] = await Promise.all([
        departmentService.getDepartments({
          search: debouncedSearch.trim(),
          has_manager: managerFilter,
        }),
        hasFilters ? departmentService.getDepartments() : Promise.resolve(null),
        !readOnly
          ? employeeService.getEmployees({ status: 'active' })
          : Promise.resolve({ employees: [] }),
      ]);

      const deptList = filteredDepts || [];
      setDepartments(deptList);
      setAllDepartments(unfilteredDepts || deptList);
      setActiveEmployees(empRes?.employees || []);
      setHasLoaded(true);
    } catch (err) {
      if (!silent) {
        setErrorMsg(extractApiError(err, 'Gagal memuat data departemen organisasi.').message);
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [debouncedSearch, managerFilter, readOnly]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useRefetchOnFocus(() => loadAllData({ silent: true }));

  const hasActiveFilters = useMemo(
    () => Boolean(search.trim() || managerFilter),
    [search, managerFilter]
  );

  const resetFilters = () => {
    setSearch('');
    setManagerFilter('');
  };

  const stats = useMemo(() => {
    const totalDepartments = allDepartments.length;
    const withManager = allDepartments.filter((dept) => Boolean(dept.manager_id)).length;
    const withoutManager = totalDepartments - withManager;
    const totalEmployees = allDepartments.reduce(
      (sum, dept) => sum + Number(dept.employees_count || 0),
      0
    );
    const avgEmployees =
      totalDepartments > 0 ? (totalEmployees / totalDepartments).toFixed(1) : '0.0';

    return {
      totalDepartments,
      withManager,
      withoutManager,
      totalEmployees,
      avgEmployees,
    };
  }, [allDepartments]);

  const managerOptions = useMemo(() => {
    if (!editingDepartment?.manager) {
      return activeEmployees;
    }

    const exists = activeEmployees.some((emp) => emp.id === editingDepartment.manager.id);
    if (exists) {
      return activeEmployees;
    }

    return [editingDepartment.manager, ...activeEmployees];
  }, [activeEmployees, editingDepartment]);

  const openDetailSheet = useCallback(async (dept) => {
    setDetailDepartment(dept);
    setDetailLoading(true);
    setDetailError('');
    try {
      const fullDetail = await departmentService.getDepartment(dept.id);
      if (fullDetail) {
        setDetailDepartment(fullDetail);
      }
    } catch (err) {
      setDetailError(
        extractApiError(err, 'Gagal memuat daftar pegawai pada departemen ini.').message
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const openCreateSheet = useCallback(() => {
    setEditingDepartment(null);
    setForm(emptyDepartmentForm());
    setFormError('');
    setFieldErrors({});
    setSheetOpen(true);
  }, []);

  const openEditSheet = useCallback((dept) => {
    setEditingDepartment(dept);
    setForm({
      code: dept.code || '',
      name: dept.name || '',
      manager_id: dept.manager_id ? String(dept.manager_id) : '',
      description: dept.description || '',
    });
    setFormError('');
    setFieldErrors({});
    setSheetOpen(true);
  }, []);

  const updateField = useCallback((field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const nextFieldErrors = {};
    const trimmedCode = form.code.trim();
    const trimmedName = form.name.trim();
    const trimmedDescription = form.description.trim();

    if (!trimmedCode) {
      nextFieldErrors.code = 'Kode departemen wajib diisi.';
    }
    if (!trimmedName) {
      nextFieldErrors.name = 'Nama departemen wajib diisi.';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setFormError('Periksa kembali isian formulir yang ditandai.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    const payload = {
      code: trimmedCode,
      name: trimmedName,
      manager_id: form.manager_id ? Number(form.manager_id) : null,
      description: trimmedDescription || null,
    };

    try {
      if (editingDepartment) {
        const res = await departmentService.updateDepartment(editingDepartment.id, payload);
        toast.success(res.message || 'Data departemen berhasil diperbarui.');
      } else {
        const res = await departmentService.createDepartment(payload);
        toast.success(res.message || 'Data departemen berhasil ditambahkan.');
      }
      setSheetOpen(false);
      markWorkspaceMutated('departments');
      await loadAllData({ silent: true });
    } catch (err) {
      const apiErr = extractApiError(err, 'Gagal menyimpan data departemen.');
      setFormError(apiErr.message);
      setFieldErrors(apiErr.errors || {});
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingDepartment) return;
    setDeleteLoading(true);

    try {
      const targetId = deletingDepartment.id;
      const res = await departmentService.deleteDepartment(targetId);
      toast.success(res.message || 'Data departemen berhasil dihapus.');
      setDeletingDepartment(null);
      setDetailDepartment((prev) => (prev?.id === targetId ? null : prev));
      markWorkspaceMutated('departments');
      await loadAllData({ silent: true });
    } catch (err) {
      toast.error(extractApiError(err, 'Departemen tidak dapat dihapus.').message);
      setDeletingDepartment(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const columns = useMemo(
    () =>
      createDepartmentColumns({
        readOnly,
        onEdit: openEditSheet,
        onDelete: setDeletingDepartment,
      }),
    [readOnly, openEditSheet]
  );

  return (
    <AppShell
      title={readOnly ? 'Direktori Departemen' : 'Departemen'}
      breadcrumb={readOnly ? 'Organisasi' : 'Master Data'}
    >
      <div className="flex flex-col gap-6">
        <DepartmentKpiGrid loading={loading} hasLoaded={hasLoaded} stats={stats} />

        <DepartmentsTableSection
          columns={columns}
          departments={departments}
          loading={loading}
          errorMsg={errorMsg}
          onRetry={loadAllData}
          search={search}
          onSearchChange={setSearch}
          managerFilter={managerFilter}
          onManagerFilterChange={setManagerFilter}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={resetFilters}
          readOnly={readOnly}
          onCreate={openCreateSheet}
          onRowClick={openDetailSheet}
        />
      </div>

      <DepartmentDetailSheet
        department={detailDepartment}
        detailLoading={detailLoading}
        detailError={detailError}
        onRetry={() => detailDepartment && openDetailSheet(detailDepartment)}
        readOnly={readOnly}
        onClose={() => setDetailDepartment(null)}
        onEdit={(target) => {
          setDetailDepartment(null);
          openEditSheet(target);
        }}
      />

      <DepartmentFormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        editingDepartment={editingDepartment}
        form={form}
        onFieldChange={updateField}
        formError={formError}
        fieldErrors={fieldErrors}
        submitting={submitting}
        onSubmit={handleSubmit}
        managerOptions={managerOptions}
      />

      <ConfirmDialog
        open={Boolean(deletingDepartment)}
        onOpenChange={(open) => {
          if (!open && !deleteLoading) setDeletingDepartment(null);
        }}
        title="Hapus Departemen?"
        description={
          deletingDepartment ? (
            <>
              Anda akan menghapus departemen{' '}
              <span className="font-semibold text-foreground">{deletingDepartment.name}</span> (
              <span className="font-mono font-normal tabular-nums">{deletingDepartment.code}</span>
              ).
              {(Number(deletingDepartment.employees_count || 0) > 0 ||
                Number(deletingDepartment.tasks_count || 0) > 0) && (
                <span className="mt-2.5 block rounded-[6px] border border-warning-border bg-warning-subtle px-3.5 py-2.5 text-xs text-warning tabular-nums">
                  Perhatian: Departemen ini masih memiliki{' '}
                  {deletingDepartment.employees_count || 0} pegawai dan{' '}
                  {deletingDepartment.tasks_count || 0} tugas terkait. Sistem akan menolak
                  penghapusan untuk menjaga integritas data.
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
