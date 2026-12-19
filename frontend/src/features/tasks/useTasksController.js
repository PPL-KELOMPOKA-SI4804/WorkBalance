import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { toApiDate } from '@/lib/format';
import { extractApiError } from '@/services/api';
import { departmentService } from '@/services/departmentService';
import { taskService } from '@/services/taskService';
import { INITIAL_TASK_SUMMARY, emptyTaskForm } from './taskMeta';

export function useTasksController({ readOnly }) {
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [tasks, setTasks] = useState([]);
  const [summary, setSummary] = useState(INITIAL_TASK_SUMMARY);
  const [departments, setDepartments] = useState([]);

  // Filters & View Mode
  const [viewMode, setViewMode] = useState('list');
  const [movingTaskId, setMovingTaskId] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [dueFilter, setDueFilter] = useState('');

  // Detail Sheet State
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);

  // Create / Edit Sheet State
  const [formSheetOpen, setFormSheetOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [form, setForm] = useState(() => emptyTaskForm([]));
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Delete ConfirmDialog State
  const [deletingTask, setDeletingTask] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadAllData = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) {
        setLoading(true);
        setErrorMsg('');
      }

      try {
        const [tasksRes, deptsRes] = await Promise.all([
          taskService.getTasks({
            search: search.trim(),
            status: statusFilter,
            priority: priorityFilter,
            department_id: departmentFilter,
            due_filter: dueFilter,
          }),
          !readOnly ? departmentService.getDepartments() : Promise.resolve(null),
        ]);

        const taskList = tasksRes?.tasks || [];
        setTasks(taskList);
        setSummary(tasksRes?.summary || INITIAL_TASK_SUMMARY);

        if (Array.isArray(deptsRes)) {
          setDepartments(deptsRes);
        } else {
          setDepartments((prev) => {
            const map = new Map(prev.map((d) => [d.id, d]));
            taskList.forEach((task) => {
              if (task.department) {
                map.set(task.department.id, task.department);
              }
            });
            return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
          });
        }
        setHasLoadedOnce(true);
      } catch (err) {
        if (!silent) {
          setErrorMsg(extractApiError(err, 'Gagal memuat data tugas organisasi.').message);
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [search, statusFilter, priorityFilter, departmentFilter, dueFilter, readOnly]
  );

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useRefetchOnFocus(() => loadAllData({ silent: true }), { scope: 'tasks' });

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        search.trim() || statusFilter || priorityFilter || departmentFilter || dueFilter
      ),
    [search, statusFilter, priorityFilter, departmentFilter, dueFilter]
  );

  const resetFilters = useCallback(() => {
    setSearch('');
    setStatusFilter('');
    setPriorityFilter('');
    setDepartmentFilter('');
    setDueFilter('');
  }, []);

  const openDetailSheet = useCallback(async (task) => {
    setSelectedTask(task);
    setDetailSheetOpen(true);
    setDetailLoading(true);

    try {
      const detail = await taskService.getTask(task.id);
      setSelectedTask(detail);
    } catch (err) {
      toast.error(extractApiError(err, 'Gagal memuat detail tugas.').message);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const openCreateSheet = useCallback(() => {
    setEditingTask(null);
    setForm(emptyTaskForm(departments));
    setFormError('');
    setFormSheetOpen(true);
  }, [departments]);

  const openEditSheet = useCallback((task) => {
    setEditingTask(task);
    setForm({
      title: task.title || '',
      department_id: task.department_id ? String(task.department_id) : '',
      estimated_hours: String(Number(task.estimated_hours || 1)),
      priority: task.priority || 'medium',
      due_date: toApiDate(task.due_date),
      status: task.status || 'open',
      description: task.description || '',
    });
    setFormError('');
    setFormSheetOpen(true);
  }, []);

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      setFormError('');

      const title = form.title.trim();
      const estimated = Number(form.estimated_hours);
      const dueDateApi = toApiDate(form.due_date);

      if (!title) {
        setFormError('Judul tugas wajib diisi.');
        return;
      }
      if (!form.department_id) {
        setFormError('Departemen wajib dipilih.');
        return;
      }
      if (Number.isNaN(estimated) || estimated < 0.5 || estimated > 500) {
        setFormError('Estimasi waktu harus antara 0.5 hingga 500 jam.');
        return;
      }
      if (!dueDateApi) {
        setFormError('Tenggat waktu wajib diisi.');
        return;
      }

      setSubmitting(true);

      const payload = {
        title,
        department_id: Number(form.department_id),
        estimated_hours: estimated,
        priority: form.priority,
        due_date: dueDateApi,
        status: form.status,
        description: form.description.trim() || null,
      };

      try {
        if (editingTask) {
          const res = await taskService.updateTask(editingTask.id, payload);
          toast.success(res.message || 'Data tugas berhasil diperbarui.');
        } else {
          const res = await taskService.createTask(payload);
          toast.success(res.message || 'Tugas baru berhasil ditambahkan.');
        }
        setFormSheetOpen(false);
        markWorkspaceMutated('tasks');
        await loadAllData({ silent: true });
      } catch (err) {
        setFormError(extractApiError(err, 'Gagal menyimpan data tugas.').message);
      } finally {
        setSubmitting(false);
      }
    },
    [form, editingTask, loadAllData]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!deletingTask) return;
    setDeleteLoading(true);

    try {
      const res = await taskService.deleteTask(deletingTask.id);
      toast.success(res.message || 'Tugas berhasil dihapus.');
      setDeletingTask(null);
      markWorkspaceMutated('tasks');
      await loadAllData({ silent: true });
    } catch (err) {
      toast.error(extractApiError(err, 'Tugas tidak dapat dihapus.').message);
      setDeletingTask(null);
    } finally {
      setDeleteLoading(false);
    }
  }, [deletingTask, loadAllData]);

  const handleMoveTaskStatus = useCallback(
    async (task, nextStatus) => {
      if (readOnly || !task || task.status === nextStatus) return;

      const previousStatus = task.status;
      setMovingTaskId(task.id);
      setTasks((prev) =>
        prev.map((item) => (item.id === task.id ? { ...item, status: nextStatus } : item))
      );
      setSelectedTask((prev) =>
        prev?.id === task.id ? { ...prev, status: nextStatus } : prev
      );

      try {
        const res = await taskService.updateTask(task.id, { status: nextStatus });
        markWorkspaceMutated('tasks');
        toast.success(res.message || 'Status tugas berhasil diperbarui.');
        await loadAllData({ silent: true });
      } catch (err) {
        setTasks((prev) =>
          prev.map((item) => (item.id === task.id ? { ...item, status: previousStatus } : item))
        );
        setSelectedTask((prev) =>
          prev?.id === task.id ? { ...prev, status: previousStatus } : prev
        );
        toast.error(extractApiError(err, 'Gagal memperbarui status tugas.').message);
      } finally {
        setMovingTaskId(null);
      }
    },
    [readOnly, loadAllData]
  );

  return {
    loading,
    hasLoadedOnce,
    errorMsg,
    tasks,
    summary,
    departments,
    viewMode,
    setViewMode,
    movingTaskId,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    priorityFilter,
    setPriorityFilter,
    departmentFilter,
    setDepartmentFilter,
    dueFilter,
    setDueFilter,
    hasActiveFilters,
    resetFilters,
    detailSheetOpen,
    setDetailSheetOpen,
    detailLoading,
    selectedTask,
    openDetailSheet,
    formSheetOpen,
    setFormSheetOpen,
    editingTask,
    form,
    setForm,
    formError,
    submitting,
    openCreateSheet,
    openEditSheet,
    handleSubmit,
    deletingTask,
    setDeletingTask,
    deleteLoading,
    handleConfirmDelete,
    handleMoveTaskStatus,
    loadAllData,
  };
}
