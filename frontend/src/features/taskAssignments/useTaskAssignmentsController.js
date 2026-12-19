import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { toApiDate } from '@/lib/format';
import { extractApiError } from '@/services/api';
import { departmentService } from '@/services/departmentService';
import { employeeService } from '@/services/employeeService';
import { taskAssignmentService } from '@/services/taskAssignmentService';
import { taskService } from '@/services/taskService';
import {
  INITIAL_ASSIGNMENT_SUMMARY,
  emptyAssignmentForm,
} from './taskAssignmentMeta';

export function useTaskAssignmentsController({ readOnly }) {
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [assignments, setAssignments] = useState([]);
  const [summary, setSummary] = useState(INITIAL_ASSIGNMENT_SUMMARY);
  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);

  // Filters & View Mode
  const [viewMode, setViewMode] = useState('list');
  const [movingAssignmentId, setMovingAssignmentId] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [deadlineFilter, setDeadlineFilter] = useState('');

  // Detail Sheet State
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState(null);

  // Create / Edit Sheet State
  const [formSheetOpen, setFormSheetOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [form, setForm] = useState(() => emptyAssignmentForm([], []));
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Delete ConfirmDialog State
  const [deletingAssignment, setDeletingAssignment] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadAllData = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) {
        setLoading(true);
        setErrorMsg('');
      }

      try {
        const [assignRes, tasksRes, empRes, deptRes] = await Promise.all([
          taskAssignmentService.getTaskAssignments({
            search: search.trim(),
            status: statusFilter,
            employee_id: !readOnly ? employeeFilter : '',
            department_id: departmentFilter,
            deadline_filter: deadlineFilter,
          }),
          !readOnly ? taskService.getTasks() : Promise.resolve(null),
          !readOnly ? employeeService.getEmployees({ status: 'active' }) : Promise.resolve(null),
          !readOnly ? departmentService.getDepartments() : Promise.resolve(null),
        ]);

        const assignmentList = assignRes?.assignments || [];
        setAssignments(assignmentList);
        setSummary(assignRes?.summary || INITIAL_ASSIGNMENT_SUMMARY);

        if (!readOnly) {
          setTasks(tasksRes?.tasks || []);
          setEmployees(empRes?.employees || []);
          setDepartments(deptRes || []);
        } else {
          setDepartments((prev) => {
            const map = new Map(prev.map((d) => [d.id, d]));
            assignmentList.forEach((item) => {
              if (item.task?.department) {
                map.set(item.task.department.id, item.task.department);
              }
              if (item.employee?.department) {
                map.set(item.employee.department.id, item.employee.department);
              }
            });
            return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
          });
        }
        setHasLoadedOnce(true);
      } catch (err) {
        if (!silent) {
          setErrorMsg(extractApiError(err, 'Gagal memuat data penugasan pekerjaan.').message);
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [search, statusFilter, employeeFilter, departmentFilter, deadlineFilter, readOnly]
  );

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useRefetchOnFocus(() => loadAllData({ silent: true }), {
    scope: 'task-assignments',
  });

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        search.trim() || statusFilter || employeeFilter || departmentFilter || deadlineFilter
      ),
    [search, statusFilter, employeeFilter, departmentFilter, deadlineFilter]
  );

  const resetFilters = useCallback(() => {
    setSearch('');
    setStatusFilter('');
    setEmployeeFilter('');
    setDepartmentFilter('');
    setDeadlineFilter('');
  }, []);

  const taskOptions = useMemo(() => {
    const filtered = tasks.filter(
      (task) =>
        task.status !== 'cancelled' || (editingAssignment && editingAssignment.task_id === task.id)
    );
    if (
      editingAssignment?.task &&
      !filtered.some((t) => String(t.id) === String(editingAssignment.task_id))
    ) {
      return [editingAssignment.task, ...filtered];
    }
    return filtered;
  }, [tasks, editingAssignment]);

  const employeeOptions = useMemo(() => {
    if (
      editingAssignment?.employee &&
      !employees.some((emp) => String(emp.id) === String(editingAssignment.employee_id))
    ) {
      return [editingAssignment.employee, ...employees];
    }
    return employees;
  }, [employees, editingAssignment]);

  const openDetailSheet = useCallback(async (assignment) => {
    setSelectedAssignment(assignment);
    setDetailSheetOpen(true);
    setDetailLoading(true);

    try {
      const detail = await taskAssignmentService.getTaskAssignment(assignment.id);
      setSelectedAssignment(detail);
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal memuat detail penugasan.').message);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const openCreateSheet = useCallback(() => {
    setEditingAssignment(null);
    setForm(emptyAssignmentForm(tasks, employees));
    setFormError('');
    setFormSheetOpen(true);
  }, [tasks, employees]);

  const openEditSheet = useCallback((assignment) => {
    setEditingAssignment(assignment);
    setForm({
      task_id: assignment.task_id ? String(assignment.task_id) : '',
      employee_id: assignment.employee_id ? String(assignment.employee_id) : '',
      deadline: toApiDate(assignment.deadline),
      status: assignment.status || 'assigned',
    });
    setFormError('');
    setFormSheetOpen(true);
  }, []);

  const handleTaskSelectChange = useCallback(
    (taskIdValue) => {
      const matchedTask = tasks.find((t) => String(t.id) === String(taskIdValue));
      setForm((prev) => ({
        ...prev,
        task_id: taskIdValue,
        deadline:
          !editingAssignment && matchedTask?.due_date
            ? toApiDate(matchedTask.due_date)
            : prev.deadline,
      }));
    },
    [tasks, editingAssignment]
  );

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      setFormError('');

      const deadlineApi = toApiDate(form.deadline);

      if (!form.task_id) {
        setFormError('Tugas yang ditugaskan wajib dipilih.');
        return;
      }
      if (!form.employee_id) {
        setFormError('Pegawai penerima wajib dipilih.');
        return;
      }
      if (!deadlineApi) {
        setFormError('Tenggat penugasan wajib diisi.');
        return;
      }

      setSubmitting(true);

      const payload = {
        task_id: Number(form.task_id),
        employee_id: Number(form.employee_id),
        deadline: deadlineApi,
        status: form.status,
      };

      try {
        if (editingAssignment) {
          const res = await taskAssignmentService.updateTaskAssignment(
            editingAssignment.id,
            payload
          );
          toast.success(res.message || 'Data penugasan berhasil diperbarui.');
        } else {
          const res = await taskAssignmentService.createTaskAssignment(payload);
          toast.success(res.message || 'Penugasan pegawai berhasil ditambahkan.');
        }
        setFormSheetOpen(false);
        markWorkspaceMutated('task-assignments');
        await loadAllData({ silent: true });
      } catch (err) {
        setFormError(extractApiError(err, 'Gagal menyimpan penugasan pegawai.').message);
      } finally {
        setSubmitting(false);
      }
    },
    [form, editingAssignment, loadAllData]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!deletingAssignment) return;
    setDeleteLoading(true);

    try {
      const res = await taskAssignmentService.deleteTaskAssignment(deletingAssignment.id);
      toast.success(res.message || 'Data penugasan berhasil dihapus.');
      setDeletingAssignment(null);
      markWorkspaceMutated('task-assignments');
      await loadAllData({ silent: true });
    } catch (err) {
      toast.error(extractApiError(err, 'Penugasan tidak dapat dihapus.').message);
      setDeletingAssignment(null);
    } finally {
      setDeleteLoading(false);
    }
  }, [deletingAssignment, loadAllData]);

  const handleMoveAssignmentStatus = useCallback(
    async (assignment, nextStatus) => {
      if (readOnly || !assignment || assignment.status === nextStatus) return;

      const previousStatus = assignment.status;
      setMovingAssignmentId(assignment.id);
      setAssignments((prev) =>
        prev.map((item) =>
          item.id === assignment.id ? { ...item, status: nextStatus } : item
        )
      );
      setSelectedAssignment((prev) =>
        prev?.id === assignment.id ? { ...prev, status: nextStatus } : prev
      );

      try {
        const res = await taskAssignmentService.updateTaskAssignment(assignment.id, {
          status: nextStatus,
        });
        markWorkspaceMutated('task-assignments');
        toast.success(res.message || 'Status penugasan berhasil diperbarui.');
        await loadAllData({ silent: true });
      } catch (err) {
        setAssignments((prev) =>
          prev.map((item) =>
            item.id === assignment.id ? { ...item, status: previousStatus } : item
          )
        );
        setSelectedAssignment((prev) =>
          prev?.id === assignment.id ? { ...prev, status: previousStatus } : prev
        );
        toast.error(extractApiError(err, 'Gagal memperbarui status penugasan.').message);
      } finally {
        setMovingAssignmentId(null);
      }
    },
    [readOnly, loadAllData]
  );

  return {
    loading,
    hasLoadedOnce,
    errorMsg,
    assignments,
    summary,
    employees,
    departments,
    viewMode,
    setViewMode,
    movingAssignmentId,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    employeeFilter,
    setEmployeeFilter,
    departmentFilter,
    setDepartmentFilter,
    deadlineFilter,
    setDeadlineFilter,
    hasActiveFilters,
    resetFilters,
    detailSheetOpen,
    setDetailSheetOpen,
    detailLoading,
    selectedAssignment,
    openDetailSheet,
    formSheetOpen,
    setFormSheetOpen,
    editingAssignment,
    form,
    setForm,
    formError,
    submitting,
    taskOptions,
    employeeOptions,
    openCreateSheet,
    openEditSheet,
    handleTaskSelectChange,
    handleSubmit,
    deletingAssignment,
    setDeletingAssignment,
    deleteLoading,
    handleConfirmDelete,
    handleMoveAssignmentStatus,
    loadAllData,
  };
}
