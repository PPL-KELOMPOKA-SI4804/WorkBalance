import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/context/AuthContext';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { extractApiError } from '@/services/api';
import { workplaceIssueService } from '@/services/workplaceIssueService';
import { ConfirmDialog } from '@/components/workbalance';
import { WorkplaceFollowUpSheet } from '@/features/workplaceIssues/WorkplaceFollowUpSheet';
import { buildWorkplaceIssueColumns } from '@/features/workplaceIssues/workplaceIssueColumns';
import { WorkplaceIssueDetailSheet } from '@/features/workplaceIssues/WorkplaceIssueDetailSheet';
import { WorkplaceIssueFormSheet } from '@/features/workplaceIssues/WorkplaceIssueFormSheet';
import { WorkplaceIssueKpiRow } from '@/features/workplaceIssues/WorkplaceIssueKpiRow';
import {
  DEFAULT_SUMMARY,
  emptyIssueForm,
  PRESET_CATEGORIES,
} from '@/features/workplaceIssues/workplaceIssueMeta';
import { WorkplaceIssuesTableSection } from '@/features/workplaceIssues/WorkplaceIssuesTableSection';

export default function WorkplaceIssuesPage() {
  const { user } = useAuth();
  const isEmployee = user?.role === 'employee';
  const canHandle = user?.role === 'admin' || user?.role === 'manager';
  const defaultDepartmentId = user?.employee?.department_id || '';

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [issues, setIssues] = useState([]);
  const [apiCategories, setApiCategories] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [summary, setSummary] = useState(DEFAULT_SUMMARY);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');

  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [detailIssue, setDetailIssue] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [formSheetOpen, setFormSheetOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState(null);
  const [issueForm, setIssueForm] = useState(() => emptyIssueForm(defaultDepartmentId));
  const [formError, setFormError] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);

  const [followUpSheetOpen, setFollowUpSheetOpen] = useState(false);
  const [followUpIssue, setFollowUpIssue] = useState(null);
  const [followUpForm, setFollowUpForm] = useState({
    status: 'in_progress',
    resolution_notes: '',
  });
  const [followUpError, setFollowUpError] = useState('');
  const [followUpSubmitting, setFollowUpSubmitting] = useState(false);

  const [deletingIssue, setDeletingIssue] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadAllData = useCallback(
    async (options) => {
      const silent = Boolean(options?.silent);
      if (!silent) {
        setLoading(true);
        setErrorMsg('');
      }

      try {
        const data = await workplaceIssueService.getIssues({
          search: search.trim(),
          status: statusFilter,
          category: categoryFilter,
          department_id: departmentFilter,
        });

        setIssues(data?.issues || []);
        setApiCategories(data?.categories || []);
        setDepartments(data?.departments || []);
        setSummary(data?.summary || DEFAULT_SUMMARY);
      } catch (err) {
        if (!silent) {
          setErrorMsg(
            extractApiError(err, 'Gagal memuat daftar laporan permasalahan kerja.').message
          );
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [search, statusFilter, categoryFilter, departmentFilter]
  );

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useRefetchOnFocus(() => loadAllData({ silent: true }));

  const categoryOptions = useMemo(
    () => Array.from(new Set([...PRESET_CATEGORIES, ...apiCategories])),
    [apiCategories]
  );

  const formCategoryOptions = useMemo(
    () =>
      Array.from(
        new Set([...PRESET_CATEGORIES, ...(issueForm.category ? [issueForm.category] : [])])
      ),
    [issueForm.category]
  );

  const hasActiveFilters = useMemo(
    () => Boolean(search.trim() || statusFilter || categoryFilter || departmentFilter),
    [search, statusFilter, categoryFilter, departmentFilter]
  );

  const resetFilters = useCallback(() => {
    setSearch('');
    setStatusFilter('');
    setCategoryFilter('');
    setDepartmentFilter('');
  }, []);

  const openDetailSheet = useCallback(async (issue) => {
    setDetailIssue(issue);
    setDetailSheetOpen(true);
    setDetailLoading(true);
    try {
      const fresh = await workplaceIssueService.getIssue(issue.id);
      setDetailIssue(fresh);
    } catch {
      // Keep list row snapshot if detail refresh fails
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const openCreateSheet = useCallback(() => {
    setEditingIssue(null);
    const initialDept = defaultDepartmentId || departments[0]?.id || '';
    setIssueForm(emptyIssueForm(initialDept));
    setFormError('');
    setFormSheetOpen(true);
  }, [defaultDepartmentId, departments]);

  const openEditSheet = useCallback((issue) => {
    setEditingIssue(issue);
    setIssueForm({
      category: issue.category || PRESET_CATEGORIES[0],
      department_id: issue.department_id ? String(issue.department_id) : '',
      description: issue.description || '',
    });
    setFormError('');
    setFormSheetOpen(true);
  }, []);

  const handleIssueSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const trimmedDesc = issueForm.description.trim();
    if (!issueForm.category.trim()) {
      setFormError('Kategori permasalahan wajib dipilih.');
      return;
    }
    if (trimmedDesc.length < 10) {
      setFormError(
        'Deskripsi permasalahan minimal 10 karakter agar mudah ditindaklanjuti.'
      );
      return;
    }

    setFormSubmitting(true);
    const payload = {
      category: issueForm.category.trim(),
      description: trimmedDesc,
      ...(issueForm.department_id ? { department_id: Number(issueForm.department_id) } : {}),
    };

    try {
      if (editingIssue) {
        const res = await workplaceIssueService.updateIssue(editingIssue.id, payload);
        toast.success(res.message || 'Laporan permasalahan kerja berhasil diperbarui.');
      } else {
        const res = await workplaceIssueService.createIssue(payload);
        toast.success(res.message || 'Laporan permasalahan kerja berhasil dikirim.');
      }
      setFormSheetOpen(false);
      markWorkspaceMutated('workplace-issues');
      await loadAllData({ silent: true });
    } catch (err) {
      setFormError(
        extractApiError(err, 'Gagal menyimpan laporan permasalahan kerja.').message
      );
    } finally {
      setFormSubmitting(false);
    }
  };

  const openFollowUpSheet = useCallback((issue) => {
    setFollowUpIssue(issue);
    setFollowUpForm({
      status: issue.status || 'open',
      resolution_notes: issue.resolution_notes || '',
    });
    setFollowUpError('');
    setFollowUpSheetOpen(true);
  }, []);

  const handleFollowUpSubmit = async (e) => {
    e.preventDefault();
    if (!followUpIssue) return;

    setFollowUpError('');
    const trimmedNotes = followUpForm.resolution_notes.trim();

    if (followUpForm.status === 'resolved' && trimmedNotes.length < 5) {
      setFollowUpError(
        'Mohon isi catatan penyelesaian minimal 5 karakter sebelum menandai laporan selesai.'
      );
      return;
    }

    setFollowUpSubmitting(true);
    try {
      const res = await workplaceIssueService.updateIssue(followUpIssue.id, {
        status: followUpForm.status,
        resolution_notes: trimmedNotes || null,
      });
      toast.success(res.message || 'Status tindak lanjut laporan berhasil diperbarui.');
      setFollowUpSheetOpen(false);
      markWorkspaceMutated('workplace-issues');
      await loadAllData({ silent: true });
    } catch (err) {
      setFollowUpError(
        extractApiError(err, 'Gagal memperbarui status penanganan laporan.').message
      );
    } finally {
      setFollowUpSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingIssue) return;
    setDeleteLoading(true);
    try {
      const res = await workplaceIssueService.deleteIssue(deletingIssue.id);
      toast.success(res.message || 'Laporan permasalahan kerja berhasil dihapus.');
      setDeletingIssue(null);
      markWorkspaceMutated('workplace-issues');
      await loadAllData({ silent: true });
    } catch (err) {
      toast.error(extractApiError(err, 'Laporan tidak dapat dihapus.').message);
      setDeletingIssue(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const columns = useMemo(
    () =>
      buildWorkplaceIssueColumns({
        canHandle,
        isEmployee,
        openEditSheet,
        openFollowUpSheet,
        onDeleteIssue: setDeletingIssue,
      }),
    [canHandle, isEmployee, openEditSheet, openFollowUpSheet]
  );

  return (
    <AppShell
      title="Laporan Masalah & K3"
      breadcrumb={isEmployee ? 'Ruang Kerja' : 'Kesejahteraan'}
    >
      <div className="flex flex-col gap-6">
        <WorkplaceIssueKpiRow loading={loading} isEmployee={isEmployee} summary={summary} />

        <WorkplaceIssuesTableSection
          isEmployee={isEmployee}
          columns={columns}
          issues={issues}
          categoryOptions={categoryOptions}
          departments={departments}
          loading={loading}
          errorMsg={errorMsg}
          onRetry={loadAllData}
          search={search}
          onSearchChange={setSearch}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          categoryFilter={categoryFilter}
          onCategoryFilterChange={setCategoryFilter}
          departmentFilter={departmentFilter}
          onDepartmentFilterChange={setDepartmentFilter}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={resetFilters}
          onRowClick={openDetailSheet}
          onCreateClick={openCreateSheet}
        />
      </div>

      <WorkplaceIssueDetailSheet
        open={detailSheetOpen}
        onOpenChange={setDetailSheetOpen}
        detailIssue={detailIssue}
        detailLoading={detailLoading}
        canHandle={canHandle}
        isEmployee={isEmployee}
        onFollowUp={openFollowUpSheet}
        onEdit={openEditSheet}
      />

      <WorkplaceIssueFormSheet
        open={formSheetOpen}
        onOpenChange={setFormSheetOpen}
        editingIssue={editingIssue}
        issueForm={issueForm}
        setIssueForm={setIssueForm}
        formCategoryOptions={formCategoryOptions}
        departments={departments}
        formError={formError}
        formSubmitting={formSubmitting}
        onSubmit={handleIssueSubmit}
      />

      {canHandle && (
        <WorkplaceFollowUpSheet
          open={followUpSheetOpen}
          onOpenChange={setFollowUpSheetOpen}
          followUpIssue={followUpIssue}
          followUpForm={followUpForm}
          setFollowUpForm={setFollowUpForm}
          followUpError={followUpError}
          followUpSubmitting={followUpSubmitting}
          onSubmit={handleFollowUpSubmit}
        />
      )}

      <ConfirmDialog
        open={Boolean(deletingIssue)}
        onOpenChange={(open) => {
          if (!open) setDeletingIssue(null);
        }}
        title="Hapus Laporan Permasalahan?"
        description={
          deletingIssue ? (
            <>
              Anda akan menghapus laporan kategori{' '}
              <span className="font-semibold text-foreground">
                {deletingIssue.category}
              </span>{' '}
              yang masih berstatus <span className="font-semibold">Menunggu</span>.
              Tindakan ini tidak dapat dibatalkan.
            </>
          ) : undefined
        }
        confirmLabel={deleteLoading ? 'Menghapus...' : 'Ya, Hapus Laporan'}
        loading={deleteLoading}
        onConfirm={handleConfirmDelete}
      />
    </AppShell>
  );
}
