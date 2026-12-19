import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { toApiDate, toISODateLocal } from '@/lib/format';
import { extractApiError } from '@/services/api';
import { workLogService } from '@/services/workLogService';
import { INITIAL_WORK_LOG_SUMMARY, emptyWorkLogForm } from './workLogMeta';

export function useWorkLogsController({ isAdmin, defaultEmployeeId }) {
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [workLogs, setWorkLogs] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [summary, setSummary] = useState(INITIAL_WORK_LOG_SUMMARY);

  // Filters
  const [search, setSearch] = useState('');
  const [assignmentFilter, setAssignmentFilter] = useState('');
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Detail Sheet
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailLog, setDetailLog] = useState(null);

  // Create / Edit Sheet
  const [formSheetOpen, setFormSheetOpen] = useState(false);
  const [editingLog, setEditingLog] = useState(null);
  const [form, setForm] = useState(() => emptyWorkLogForm(defaultEmployeeId));
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Delete ConfirmDialog
  const [deletingLog, setDeletingLog] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadAllData = useCallback(
    async (options) => {
      const silent = Boolean(options?.silent);
      if (!silent) {
        setLoading(true);
        setErrorMsg('');
      }

      try {
        const data = await workLogService.getWorkLogs({
          search: search.trim(),
          task_assignment_id: assignmentFilter,
          employee_id: employeeFilter,
          department_id: departmentFilter,
          date_from: toApiDate(dateFrom),
          date_to: toApiDate(dateTo),
        });

        setWorkLogs(data?.work_logs || []);
        setAssignments(data?.assignments || []);
        setDepartments(data?.departments || []);
        setEmployees(data?.employees || []);
        setSummary(data?.summary || INITIAL_WORK_LOG_SUMMARY);
        setHasLoadedOnce(true);
      } catch (err) {
        if (!silent) {
          setErrorMsg(
            extractApiError(err, 'Gagal memuat data work log dan realisasi kerja.').message
          );
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [search, assignmentFilter, employeeFilter, departmentFilter, dateFrom, dateTo]
  );

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useRefetchOnFocus(() => loadAllData({ silent: true }));

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        search.trim() ||
          assignmentFilter ||
          employeeFilter ||
          departmentFilter ||
          dateFrom ||
          dateTo
      ),
    [search, assignmentFilter, employeeFilter, departmentFilter, dateFrom, dateTo]
  );

  const resetFilters = useCallback(() => {
    setSearch('');
    setAssignmentFilter('');
    setEmployeeFilter('');
    setDepartmentFilter('');
    setDateFrom('');
    setDateTo('');
  }, []);

  const modalEligibleAssignments = useMemo(() => {
    const targetEmpId = editingLog
      ? String(editingLog.employee_id)
      : isAdmin && form.employee_id
        ? String(form.employee_id)
        : String(defaultEmployeeId);

    const eligible = assignments.filter((item) => {
      if (item.task?.status === 'cancelled') return false;
      if (!targetEmpId) return true;
      return String(item.employee_id) === targetEmpId;
    });

    if (
      editingLog?.task_assignment &&
      !eligible.some((item) => String(item.id) === String(editingLog.task_assignment_id))
    ) {
      return [
        {
          ...editingLog.task_assignment,
          estimated_hours: editingLog.task_assignment.task?.estimated_hours ?? 0,
          actual_hours: editingLog.hours_spent ?? 0,
        },
        ...eligible,
      ];
    }

    return eligible;
  }, [assignments, editingLog, isAdmin, form.employee_id, defaultEmployeeId]);

  // Work cannot be logged before the selected assignment was given (backend returns 409 otherwise)
  const selectedAssignmentDate = useMemo(() => {
    if (!form.task_assignment_id) return '';
    const selected = modalEligibleAssignments.find(
      (item) => String(item.id) === String(form.task_assignment_id)
    );
    return selected?.assigned_date || toApiDate(selected?.assigned_at) || '';
  }, [modalEligibleAssignments, form.task_assignment_id]);

  const openDetailSheet = useCallback(async (log) => {
    setDetailLog(log);
    setDetailSheetOpen(true);
    setDetailLoading(true);
    try {
      const fresh = await workLogService.getWorkLog(log.id);
      setDetailLog(fresh);
    } catch {
      // Keep list row snapshot if refresh fails
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const openCreateSheet = useCallback(
    (prefillAssignment = null) => {
      setEditingLog(null);
      const initialEmp =
        prefillAssignment?.employee_id || defaultEmployeeId || employees[0]?.id || '';
      const initialAssign = prefillAssignment?.id || '';
      setForm(emptyWorkLogForm(initialEmp, initialAssign));
      setFormError('');
      setFormSheetOpen(true);
    },
    [defaultEmployeeId, employees]
  );

  const openEditSheet = useCallback((log) => {
    setEditingLog(log);
    setForm({
      employee_id: log.employee_id ? String(log.employee_id) : '',
      task_assignment_id: log.task_assignment_id ? String(log.task_assignment_id) : '',
      work_date: toApiDate(log.work_date) || toISODateLocal(),
      hours_spent: log.hours_spent !== undefined ? String(Number(log.hours_spent)) : '1',
      activity_description: log.activity_description || '',
    });
    setFormError('');
    setFormSheetOpen(true);
  }, []);

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      setFormError('');

      const hours = Number(form.hours_spent);
      const desc = form.activity_description.trim();
      const workDateApi = toApiDate(form.work_date);

      if (isAdmin && !editingLog && !form.employee_id) {
        setFormError('Pegawai pelaksana wajib dipilih.');
        return;
      }
      if (!workDateApi) {
        setFormError('Tanggal kerja wajib diisi.');
        return;
      }
      if (Number.isNaN(hours) || hours < 0.25 || hours > 24) {
        setFormError('Durasi jam kerja aktual harus antara 0.25 hingga 24 jam.');
        return;
      }
      if (desc.length < 5) {
        setFormError('Deskripsi aktivitas minimal 5 karakter.');
        return;
      }

      setSubmitting(true);
      const payload = {
        task_assignment_id: form.task_assignment_id ? Number(form.task_assignment_id) : null,
        work_date: workDateApi,
        hours_spent: hours,
        activity_description: desc,
        ...(!editingLog && isAdmin && form.employee_id
          ? { employee_id: Number(form.employee_id) }
          : {}),
      };

      try {
        if (editingLog) {
          const res = await workLogService.updateWorkLog(editingLog.id, payload);
          toast.success(res.message || 'Catatan work log berhasil diperbarui.');
        } else {
          const res = await workLogService.createWorkLog(payload);
          toast.success(res.message || 'Catatan work log berhasil disimpan.');
        }
        setFormSheetOpen(false);
        markWorkspaceMutated('work-logs');
        await loadAllData({ silent: true });
      } catch (err) {
        setFormError(extractApiError(err, 'Gagal menyimpan catatan work log.').message);
      } finally {
        setSubmitting(false);
      }
    },
    [form, isAdmin, editingLog, loadAllData]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!deletingLog) return;
    setDeleteLoading(true);
    try {
      const res = await workLogService.deleteWorkLog(deletingLog.id);
      toast.success(res.message || 'Catatan work log berhasil dihapus.');
      setDeletingLog(null);
      markWorkspaceMutated('work-logs');
      await loadAllData({ silent: true });
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal menghapus catatan work log.').message);
      setDeletingLog(null);
    } finally {
      setDeleteLoading(false);
    }
  }, [deletingLog, loadAllData]);

  return {
    loading,
    hasLoadedOnce,
    errorMsg,
    workLogs,
    assignments,
    departments,
    employees,
    summary,
    search,
    setSearch,
    assignmentFilter,
    setAssignmentFilter,
    employeeFilter,
    setEmployeeFilter,
    departmentFilter,
    setDepartmentFilter,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    hasActiveFilters,
    resetFilters,
    modalEligibleAssignments,
    selectedAssignmentDate,
    detailSheetOpen,
    setDetailSheetOpen,
    detailLoading,
    detailLog,
    openDetailSheet,
    formSheetOpen,
    setFormSheetOpen,
    editingLog,
    form,
    setForm,
    formError,
    submitting,
    openCreateSheet,
    openEditSheet,
    handleSubmit,
    deletingLog,
    setDeletingLog,
    deleteLoading,
    handleConfirmDelete,
    loadAllData,
  };
}
