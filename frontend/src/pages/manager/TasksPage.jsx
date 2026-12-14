import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Columns3,
  Edit3,
  List,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import AppShell from '@/components/AppShell';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { daysUntilDate, formatDate, toApiDate, toISODateLocal } from '@/lib/format';
import { getInitials } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import { extractApiError } from '@/services/api';
import { departmentService } from '@/services/departmentService';
import { taskService } from '@/services/taskService';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  ConfirmDialog,
  DataTable,
  DatePicker,
  FormSheet,
  IssueKeyChip,
  KanbanBoard,
  KpiStatCard,
  RowActionsMenu,
  StatusBadge,
} from '@/components/workbalance';

const ALL_VALUE = '__all__';

const TASK_KANBAN_COLUMNS = [
  { id: 'open', label: 'Open', tone: 'info', emptyLabel: 'Belum ada tugas Open' },
  { id: 'in_progress', label: 'In Progress', tone: 'warning', emptyLabel: 'Belum ada tugas berjalan' },
  { id: 'completed', label: 'Completed', tone: 'success', emptyLabel: 'Belum ada tugas selesai' },
  { id: 'cancelled', label: 'Cancelled', tone: 'danger', emptyLabel: 'Tidak ada tugas dibatalkan' },
];

const PRIORITY_META = {
  critical: { label: 'Kritis', tone: 'danger' },
  high: { label: 'Tinggi', tone: 'warning' },
  medium: { label: 'Sedang', tone: 'info' },
  low: { label: 'Rendah', tone: 'neutral' },
};

const TASK_STATUS_META = {
  open: { label: 'Open', tone: 'info' },
  in_progress: { label: 'In Progress', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
};

const ASSIGNMENT_STATUS_META = {
  assigned: { label: 'Assigned', tone: 'info' },
  in_progress: { label: 'In Progress', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
};

function getDeadlineIndicator(dueDateStr, status) {
  if (!dueDateStr || status === 'completed' || status === 'cancelled') {
    return null;
  }

  const diffDays = daysUntilDate(dueDateStr);
  if (diffDays === null) return null;

  if (diffDays < 0) {
    return {
      text: `Lewat ${Math.abs(diffDays)} hari`,
      tone: 'danger',
    };
  }

  if (diffDays === 0) {
    return {
      text: 'Jatuh tempo hari ini',
      tone: 'warning',
    };
  }

  if (diffDays <= 7) {
    return {
      text: `H-${diffDays}`,
      tone: 'warning',
    };
  }

  return null;
}

function emptyTaskForm(departments = []) {
  const defaultDueDate = new Date();
  defaultDueDate.setDate(defaultDueDate.getDate() + 7);

  return {
    title: '',
    department_id: departments[0]?.id ? String(departments[0].id) : '',
    estimated_hours: '8',
    priority: 'medium',
    due_date: toISODateLocal(defaultDueDate),
    status: 'open',
    description: '',
  };
}

export default function TasksPage({ readOnly = false }) {
  const prefersReducedMotion = useReducedMotion();

  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [tasks, setTasks] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    active: 0,
    completed: 0,
    total_active_estimated_hours: 0,
    deadline_pressure_count: 0,
  });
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

  const loadAllData = useCallback(async ({ silent = false } = {}) => {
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
      setSummary(
        tasksRes?.summary || {
          total: 0,
          active: 0,
          completed: 0,
          total_active_estimated_hours: 0,
          deadline_pressure_count: 0,
        }
      );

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
  }, [search, statusFilter, priorityFilter, departmentFilter, dueFilter, readOnly]);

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

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setPriorityFilter('');
    setDepartmentFilter('');
    setDueFilter('');
  };

  // Detail Handler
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

  // Create / Edit Handlers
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

  const handleSubmit = async (e) => {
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
  };

  // Delete Handler
  const handleConfirmDelete = async () => {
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
  };

  const handleMoveTaskStatus = useCallback(
    async (task, nextStatus) => {
      if (readOnly || !task || task.status === nextStatus) return;

      const previousStatus = task.status;
      setMovingTaskId(task.id);
      setTasks((prev) =>
        prev.map((item) =>
          item.id === task.id ? { ...item, status: nextStatus } : item
        )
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
          prev.map((item) =>
            item.id === task.id ? { ...item, status: previousStatus } : item
          )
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

  const columns = useMemo(() => {
    const cols = [
      {
        accessorKey: 'title',
        header: 'Judul Tugas',
        size: 280,
        minSize: 170,
        maxSize: 500,
        cell: ({ row }) => {
          const task = row.original;
          const title = task.title || '-';
          return (
            <div className="flex min-w-0 items-center gap-2">
              <IssueKeyChip prefix="TSK" id={task.id} size="sm" />
              <span
                className="min-w-0 truncate text-xs font-medium text-foreground"
                title={title}
              >
                {title}
              </span>
            </div>
          );
        },
      },
      {
        accessorFn: (row) => row.department?.name || '-',
        id: 'department',
        header: 'Departemen',
        size: 175,
        minSize: 115,
        maxSize: 320,
        cell: ({ row }) => {
          const dept = row.original.department;
          if (!dept) {
            return <span className="text-xs text-muted-foreground">-</span>;
          }
          const label = dept.code ? `${dept.code} · ${dept.name}` : dept.name || '-';
          return (
            <div className="flex min-w-0 items-center gap-1.5" title={label}>
              {dept.code && <IssueKeyChip code={dept.code} size="sm" />}
              <span className="truncate text-xs text-foreground">{dept.name || '-'}</span>
            </div>
          );
        },
      },
      {
        accessorFn: (row) => row.description || '',
        id: 'description',
        header: 'Deskripsi',
        size: 250,
        minSize: 140,
        maxSize: 520,
        cell: ({ row }) => {
          const desc = row.original.description?.trim();
          return (
            <span
              className="block truncate text-xs text-muted-foreground"
              title={desc || undefined}
            >
              {desc || '-'}
            </span>
          );
        },
      },
      {
        accessorFn: (row) => Number(row.estimated_hours || 0),
        id: 'estimated_hours',
        header: 'Estimasi',
        size: 105,
        minSize: 84,
        maxSize: 160,
        cell: ({ row }) => {
          const hours = Number(row.original.estimated_hours || 0);
          const label = `${hours.toFixed(1)} jam`;
          return (
            <span
              className="block truncate text-xs font-medium whitespace-nowrap text-foreground tabular-nums"
              title={label}
            >
              {label}
            </span>
          );
        },
      },
      {
        accessorKey: 'priority',
        header: 'Prioritas',
        size: 120,
        minSize: 94,
        maxSize: 180,
        cell: ({ row }) => {
          const meta = PRIORITY_META[row.original.priority] || PRIORITY_META.medium;
          return (
            <div className="whitespace-nowrap">
              <StatusBadge tone={meta.tone} label={meta.label} />
            </div>
          );
        },
      },
      {
        accessorKey: 'due_date',
        header: 'Tenggat',
        size: 165,
        minSize: 130,
        maxSize: 230,
        cell: ({ row }) => {
          const task = row.original;
          const deadlineHint = getDeadlineIndicator(task.due_date, task.status);
          const formatted = formatDate(task.due_date);
          return (
            <span
              title={deadlineHint?.text ? `${formatted} · ${deadlineHint.text}` : formatted}
              className={cn(
                'block truncate text-xs font-medium whitespace-nowrap tabular-nums',
                deadlineHint?.tone === 'danger' ? 'text-danger' : 'text-foreground'
              )}
            >
              {formatted}
            </span>
          );
        },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        size: 130,
        minSize: 102,
        maxSize: 190,
        cell: ({ row }) => {
          const meta = TASK_STATUS_META[row.original.status] || TASK_STATUS_META.open;
          return (
            <div className="whitespace-nowrap">
              <StatusBadge tone={meta.tone} label={meta.label} />
            </div>
          );
        },
      },
      {
        accessorFn: (row) => row.creator?.full_name || '-',
        id: 'creator',
        header: 'Pembuat',
        size: 175,
        minSize: 120,
        maxSize: 300,
        cell: ({ row }) => {
          const creatorName = row.original.creator?.full_name || '-';
          return (
            <span
              className="block truncate text-xs text-foreground"
              title={creatorName !== '-' ? creatorName : undefined}
            >
              {creatorName}
            </span>
          );
        },
      },
      {
        accessorFn: (row) => Number(row.assignments_count ?? 0),
        id: 'assignments_count',
        header: 'Penugasan',
        size: 110,
        minSize: 88,
        maxSize: 170,
        cell: ({ row }) => {
          const count = Number(row.original.assignments_count ?? 0);
          return (
            <span className="block truncate text-xs font-medium whitespace-nowrap text-foreground tabular-nums">
              {count} orang
            </span>
          );
        },
      },
    ];

    if (!readOnly) {
      cols.push({
        id: 'actions',
        header: () => <span className="sr-only">Aksi</span>,
        enableSorting: false,
        enableResizing: false,
        size: 64,
        minSize: 56,
        maxSize: 72,
        cell: ({ row }) => {
          const task = row.original;
          return (
            <RowActionsMenu
              ariaLabel="Menu aksi tugas"
              items={[
                {
                  label: 'Ubah',
                  icon: Edit3,
                  onSelect: () => openEditSheet(task),
                },
                {
                  label: 'Hapus',
                  icon: Trash2,
                  variant: 'destructive',
                  onSelect: () => setDeletingTask(task),
                },
              ]}
            />
          );
        },
      });
    }

    return cols;
  }, [openEditSheet, readOnly]);

  const selectedPriorityMeta = selectedTask
    ? PRIORITY_META[selectedTask.priority] || PRIORITY_META.medium
    : PRIORITY_META.medium;
  const selectedStatusMeta = selectedTask
    ? TASK_STATUS_META[selectedTask.status] || TASK_STATUS_META.open
    : TASK_STATUS_META.open;
  const selectedDeadlineHint = selectedTask
    ? getDeadlineIndicator(selectedTask.due_date, selectedTask.status)
    : null;
  const deadlinePressureCount = Number(summary.deadline_pressure_count || 0);

  const viewSwitcher = (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      spacing={0}
      aria-label="Pilih tampilan tugas"
      value={viewMode}
      onValueChange={(val) => {
        if (val) setViewMode(val);
      }}
    >
      <ToggleGroupItem value="list" aria-label="Tampilan Daftar">
        <List className="size-3.5" />
        <span>Daftar</span>
      </ToggleGroupItem>
      <ToggleGroupItem value="board" aria-label="Tampilan Papan Kanban">
        <Columns3 className="size-3.5" />
        <span>Papan</span>
      </ToggleGroupItem>
    </ToggleGroup>
  );

  const primaryCreateButton = !readOnly ? (
    <Button
      variant="default"
      size="sm"
      className="h-8 px-3"
      onClick={openCreateSheet}
    >
      <Plus data-icon="inline-start" className="size-4" />
      Tambah Tugas
    </Button>
  ) : null;

  const filterControls = (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        name="status_filter"
        value={statusFilter || ALL_VALUE}
        onValueChange={(val) => setStatusFilter(val === ALL_VALUE ? '' : val)}
      >
        <SelectTrigger
          id="tasks-filter-status"
          aria-label="Filter Status"
          className="h-8 w-36 rounded-[6px] text-xs data-[size=default]:h-8"
        >
          <SelectValue placeholder="Semua Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL_VALUE}>Semua Status</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>

      <Select
        name="priority_filter"
        value={priorityFilter || ALL_VALUE}
        onValueChange={(val) => setPriorityFilter(val === ALL_VALUE ? '' : val)}
      >
        <SelectTrigger
          id="tasks-filter-priority"
          aria-label="Filter Prioritas"
          className="h-8 w-36 rounded-[6px] text-xs data-[size=default]:h-8"
        >
          <SelectValue placeholder="Semua Prioritas" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL_VALUE}>Semua Prioritas</SelectItem>
            <SelectItem value="critical">Kritis</SelectItem>
            <SelectItem value="high">Tinggi</SelectItem>
            <SelectItem value="medium">Sedang</SelectItem>
            <SelectItem value="low">Rendah</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>

      <Select
        name="department_filter"
        value={departmentFilter || ALL_VALUE}
        onValueChange={(val) => setDepartmentFilter(val === ALL_VALUE ? '' : val)}
      >
        <SelectTrigger
          id="tasks-filter-department"
          aria-label="Filter Departemen"
          className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
        >
          <SelectValue placeholder="Semua Departemen" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL_VALUE}>Semua Departemen</SelectItem>
            {departments.map((dept) => (
              <SelectItem key={dept.id} value={String(dept.id)}>
                {dept.code ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">
                      {dept.code}
                    </span>
                    <span>{dept.name}</span>
                  </span>
                ) : (
                  dept.name
                )}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <Select
        name="due_filter"
        value={dueFilter || ALL_VALUE}
        onValueChange={(val) => setDueFilter(val === ALL_VALUE ? '' : val)}
      >
        <SelectTrigger
          id="tasks-filter-due"
          aria-label="Filter Tenggat"
          className="h-8 w-44 rounded-[6px] text-xs data-[size=default]:h-8"
        >
          <SelectValue placeholder="Semua Tenggat" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={ALL_VALUE}>Semua Tenggat</SelectItem>
            <SelectItem value="due_soon">Jatuh Tempo ≤ 7 Hari</SelectItem>
            <SelectItem value="overdue">Melewati Tenggat</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>

      <AnimatePresence initial={false}>
        {hasActiveFilters && (
          <motion.div
            key="tasks-reset-filters"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.15 }}
          >
            <Button
              variant="ghost"
              size="sm"
              className="h-8"
              onClick={resetFilters}
            >
              <RotateCcw data-icon="inline-start" className="size-4" />
              Reset
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  return (
    <AppShell
      title={readOnly ? 'Tugas Tim' : 'Katalog Tugas'}
      breadcrumb={readOnly ? 'Ruang Kerja' : 'Operasional'}
    >
      <div className="flex flex-col gap-6">
        {/* 4 KPI Summary Cards */}
        {loading && !hasLoadedOnce ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <Skeleton key={n} className="h-32 rounded-[8px]" />
            ))}
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiStatCard
              label="Tugas Aktif"
              value={summary.active ?? 0}
              unit="tugas"
              icon={ClipboardList}
              hint={`Dari ${summary.total ?? 0} total tugas`}
            />

            <KpiStatCard
              label="Estimasi Jam Aktif"
              value={Number(summary.total_active_estimated_hours || 0).toFixed(1)}
              unit="jam"
              icon={Clock}
              hint="Beban kerja terencana"
            />

            <KpiStatCard
              label="Tekanan Tenggat"
              value={deadlinePressureCount}
              unit="tugas"
              icon={AlertTriangle}
              statusTone={deadlinePressureCount > 0 ? 'warning' : 'success'}
              statusLabel={deadlinePressureCount > 0 ? '≤ 7 hari / lewat' : 'Tenggat terkendali'}
            />

            <KpiStatCard
              label="Tugas Selesai"
              value={summary.completed ?? 0}
              unit="tugas"
              icon={CheckCircle2}
              status="completed"
              statusLabel="Selesai"
            />
          </section>
        )}

        {/* Tasks View: DynamicTable (Daftar) or Jira KanbanBoard (Papan) */}
        {viewMode === 'list' ? (
          <DataTable
            title={readOnly ? 'Katalog Tugas Tim' : 'Rencana Tugas'}
            countLabel="tugas"
            columns={columns}
            data={tasks}
            loading={loading}
            error={errorMsg}
            onRetry={loadAllData}
            searchable
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Cari judul tugas, deskripsi, atau departemen..."
            pageSize={10}
            onRowClick={(task) => openDetailSheet(task)}
            emptyTitle={hasActiveFilters ? 'Tidak ada tugas yang sesuai filter' : 'Belum ada data tugas'}
            emptyDescription={
              hasActiveFilters
                ? 'Ubah kata kunci pencarian atau setel ulang filter untuk melihat katalog tugas.'
                : 'Tambahkan tugas pertama lengkap dengan estimasi waktu, prioritas, dan tenggat.'
            }
            emptyAction={
              <div className="flex flex-wrap items-center justify-center gap-2">
                {hasActiveFilters && (
                  <Button variant="outline" size="sm" onClick={resetFilters}>
                    <RotateCcw data-icon="inline-start" className="size-4" />
                    Setel Ulang Filter
                  </Button>
                )}
                {primaryCreateButton}
              </div>
            }
            filterSlot={filterControls}
            actionsSlot={
              <div className="flex flex-wrap items-center gap-2">
                {viewSwitcher}
                {primaryCreateButton}
              </div>
            }
          />
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-3 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-4 shadow-[var(--ds-shadow-raised)]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <h3 className="font-heading text-[15px] font-semibold tracking-[-0.015em] text-foreground">
                    {readOnly ? 'Papan Tugas Tim' : 'Papan Kanban Tugas'}
                  </h3>
                  <span className="inline-flex h-5 items-center rounded-[4px] bg-secondary px-1.5 font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
                    {tasks.length} tugas
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {viewSwitcher}
                  {primaryCreateButton}
                </div>
              </div>

              <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                <div className="relative w-full lg:max-w-xs">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-[var(--ds-icon-subtlest)]"
                  />
                  <Input
                    id="tasks-board-search"
                    name="tasks_board_search"
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari judul tugas atau departemen..."
                    className="h-8 rounded-[6px] pl-8 pr-7 text-xs sm:text-[13px]"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      aria-label="Hapus pencarian"
                      className="absolute top-1/2 right-2 -translate-y-1/2 rounded-[4px] p-0.5 text-muted-foreground transition-colors hover:bg-hover-surface-strong hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>

                {filterControls}
              </div>
            </div>

            <KanbanBoard
              columns={TASK_KANBAN_COLUMNS}
              items={tasks}
              loading={loading}
              error={errorMsg}
              onRetry={loadAllData}
              canMove={!readOnly}
              movingItemId={movingTaskId}
              onMoveStatus={handleMoveTaskStatus}
              onCardClick={openDetailSheet}
              emptyTitle={hasActiveFilters ? 'Tidak ada tugas yang sesuai filter' : 'Belum ada data tugas'}
              emptyDescription={
                hasActiveFilters
                  ? 'Ubah kata kunci pencarian atau setel ulang filter untuk melihat papan tugas.'
                  : 'Tambahkan tugas pertama lengkap dengan estimasi waktu, prioritas, dan tenggat.'
              }
              emptyAction={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {hasActiveFilters && (
                    <Button variant="outline" size="sm" onClick={resetFilters}>
                      <RotateCcw data-icon="inline-start" className="size-4" />
                      Setel Ulang Filter
                    </Button>
                  )}
                  {primaryCreateButton}
                </div>
              }
              getCardProps={(task) => {
                const prioMeta = PRIORITY_META[task.priority] || PRIORITY_META.medium;
                const deadlineHint = getDeadlineIndicator(task.due_date, task.status);
                const estHours = Number(task.estimated_hours || 0).toFixed(1);
                return {
                  keyPrefix: 'TSK',
                  keyId: task.id,
                  keyIcon: ClipboardList,
                  keyTone: 'info',
                  title: task.title,
                  subtitle: task.department?.name || task.department?.code || undefined,
                  badges: [
                    {
                      key: `prio-${task.id}`,
                      tone: prioMeta.tone,
                      label: prioMeta.label,
                    },
                    ...(task.department?.code
                      ? [
                          <IssueKeyChip
                            key={`dept-${task.id}`}
                            code={task.department.code}
                            size="sm"
                          />,
                        ]
                      : []),
                  ],
                  meta: (
                    <span className="inline-flex items-center gap-3 tabular-nums">
                      <span>{estHours}j estimasi</span>
                      <span>{Number(task.assignments_count ?? 0)} orang</span>
                    </span>
                  ),
                  dueLabel: deadlineHint?.text || formatDate(task.due_date),
                  isOverdue: deadlineHint?.tone === 'danger',
                  assigneeName: task.creator?.full_name,
                };
              }}
            />
          </div>
        )}
      </div>

      {/* 2-Column Jira Issue Detail Drawer */}
      <FormSheet
        open={detailSheetOpen && Boolean(selectedTask)}
        onOpenChange={setDetailSheetOpen}
        title={selectedTask?.title || 'Detail Tugas'}
        description={
          selectedTask
            ? `${selectedTask.department?.name || '-'} · Tenggat ${formatDate(selectedTask.due_date)}`
            : undefined
        }
        headerBadge={
          selectedTask && (
            <>
              <IssueKeyChip prefix="TSK" id={selectedTask.id} icon={ClipboardList} tone="info" />
              <StatusBadge
                tone={selectedPriorityMeta.tone}
                label={`Prioritas ${selectedPriorityMeta.label}`}
              />
              <StatusBadge tone={selectedStatusMeta.tone} label={selectedStatusMeta.label} />
              {selectedDeadlineHint && (
                <StatusBadge
                  tone={selectedDeadlineHint.tone}
                  label={selectedDeadlineHint.text}
                />
              )}
            </>
          )
        }
        metaTitle="Detail Tugas"
        metaPanel={
          selectedTask && (
            <dl className="flex flex-col gap-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Departemen</dt>
                <dd className="flex items-center gap-1.5 text-right font-medium text-foreground">
                  {selectedTask.department?.code && (
                    <IssueKeyChip code={selectedTask.department.code} size="sm" />
                  )}
                  <span>{selectedTask.department?.name || '-'}</span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Pembuat Tugas</dt>
                <dd className="text-right font-medium text-foreground">
                  {selectedTask.creator?.full_name || '-'}
                </dd>
              </div>
              <Separator />
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Estimasi Waktu</dt>
                <dd className="font-mono font-semibold text-foreground tabular-nums">
                  {Number(selectedTask.estimated_hours || 0).toFixed(1)} jam
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Tenggat Waktu</dt>
                <dd className="inline-flex items-center gap-1.5 font-medium text-foreground tabular-nums">
                  <Calendar className="size-3.5 text-muted-foreground" />
                  {formatDate(selectedTask.due_date)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  <StatusBadge tone={selectedStatusMeta.tone} label={selectedStatusMeta.label} />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Penugasan</dt>
                <dd className="font-medium text-foreground tabular-nums">
                  {selectedTask.assignments_count ?? selectedTask.assignments?.length ?? 0} orang
                </dd>
              </div>
            </dl>
          )
        }
        loading={detailLoading}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDetailSheetOpen(false)}
            >
              Tutup
            </Button>
            {!readOnly && selectedTask && (
              <Button
                type="button"
                variant="default"
                onClick={() => {
                  const target = selectedTask;
                  setDetailSheetOpen(false);
                  openEditSheet(target);
                }}
              >
                <Edit3 data-icon="inline-start" className="size-4" />
                Ubah Tugas
              </Button>
            )}
          </>
        }
      >
        {selectedTask && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <h4 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                Deskripsi Ruang Lingkup
              </h4>
              <div className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3.5 text-sm leading-relaxed text-foreground">
                {selectedTask.description || 'Tidak ada deskripsi tugas.'}
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h4 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                  Penugasan Terkait
                </h4>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {selectedTask.assignments_count ?? selectedTask.assignments?.length ?? 0} penugasan
                </span>
              </div>

              {selectedTask.assignments && selectedTask.assignments.length > 0 ? (
                <div className="divide-y divide-border overflow-hidden rounded-[6px] border border-border bg-[var(--ds-surface)]">
                  {selectedTask.assignments.map((assign) => {
                    const empName =
                      assign.employee?.full_name || `Pegawai #${assign.employee_id}`;
                    const assignMeta =
                      ASSIGNMENT_STATUS_META[assign.status] || ASSIGNMENT_STATUS_META.assigned;
                    return (
                      <div
                        key={assign.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Avatar className="size-7 shrink-0 border border-border">
                            <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                              {getInitials(empName)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex min-w-0 flex-col gap-0.5">
                            <span className="truncate text-xs font-medium text-foreground">
                              {empName}
                            </span>
                            {(assign.employee?.employee_code || assign.deadline) && (
                              <span className="inline-flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                                {assign.employee?.employee_code && (
                                  <IssueKeyChip code={assign.employee.employee_code} size="sm" />
                                )}
                                {assign.deadline && <span>Tenggat {formatDate(assign.deadline)}</span>}
                              </span>
                            )}
                          </div>
                        </div>
                        <StatusBadge tone={assignMeta.tone} label={assignMeta.label} />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="rounded-[6px] border border-border bg-[var(--ds-surface-sunken)] p-3 text-xs text-muted-foreground">
                  Belum ada pegawai yang ditugaskan pada tugas ini.
                </p>
              )}
            </div>
          </div>
        )}
      </FormSheet>

      {/* Create / Edit Slide-Over Sheet */}
      <FormSheet
        open={formSheetOpen}
        onOpenChange={(open) => {
          if (!submitting) setFormSheetOpen(open);
        }}
        title={editingTask ? 'Ubah Data Tugas' : 'Tambah Tugas Baru'}
        description="Lengkapi ruang lingkup pekerjaan, estimasi jam, prioritas, dan tenggat waktu."
        size="md"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormSheetOpen(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="task-form"
              variant="default"
              disabled={submitting}
            >
              {submitting && <Spinner data-icon="inline-start" />}
              {submitting
                ? 'Menyimpan...'
                : editingTask
                  ? 'Simpan Perubahan'
                  : 'Simpan Tugas'}
            </Button>
          </>
        }
      >
        <form id="task-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
          <AnimatePresence initial={false}>
            {formError && (
              <motion.div
                key="task-form-error"
                role="alert"
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
                className="flex items-start gap-2 rounded-[6px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs text-danger"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{formError}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="task-title" className="text-xs font-semibold">
              Judul Tugas <span className="text-danger">*</span>
            </Label>
            <Input
              id="task-title"
              name="title"
              type="text"
              required
              maxLength={200}
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="Contoh: Penyusunan Laporan Kepatuhan K3 Q4"
              className="h-9 rounded-[6px]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="task-department" className="text-xs font-semibold">
                Departemen <span className="text-danger">*</span>
              </Label>
              <Select
                name="department_id"
                value={form.department_id || undefined}
                onValueChange={(val) => setForm((prev) => ({ ...prev, department_id: val }))}
              >
                <SelectTrigger
                  id="task-department"
                  className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
                >
                  <SelectValue placeholder="Pilih Departemen" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {departments.map((dept) => (
                      <SelectItem key={dept.id} value={String(dept.id)}>
                        {dept.code ? (
                          <span className="inline-flex items-center gap-2">
                            <span className="font-mono text-xs text-muted-foreground">
                              {dept.code}
                            </span>
                            <span>{dept.name}</span>
                          </span>
                        ) : (
                          dept.name
                        )}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="task-estimated-hours" className="text-xs font-semibold">
                Estimasi Waktu (Jam) <span className="text-danger">*</span>
              </Label>
              <Input
                id="task-estimated-hours"
                name="estimated_hours"
                type="number"
                required
                min="0.5"
                max="500"
                step="0.5"
                value={form.estimated_hours}
                onChange={(e) => setForm((prev) => ({ ...prev, estimated_hours: e.target.value }))}
                className="h-9 rounded-[6px] tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="task-priority" className="text-xs font-semibold">
                Tingkat Prioritas <span className="text-danger">*</span>
              </Label>
              <Select
                name="priority"
                value={form.priority}
                onValueChange={(val) => setForm((prev) => ({ ...prev, priority: val }))}
              >
                <SelectTrigger
                  id="task-priority"
                  className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
                >
                  <SelectValue placeholder="Pilih Prioritas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="low">Rendah (Low)</SelectItem>
                    <SelectItem value="medium">Sedang (Medium)</SelectItem>
                    <SelectItem value="high">Tinggi (High)</SelectItem>
                    <SelectItem value="critical">Kritis (Critical)</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="task-due-date" className="text-xs font-semibold">
                Tenggat Waktu <span className="text-danger">*</span>
              </Label>
              <DatePicker
                id="task-due-date"
                value={form.due_date}
                onChange={(val) => setForm((prev) => ({ ...prev, due_date: val }))}
                placeholder="Pilih tanggal"
                ariaLabel="Tenggat Waktu"
                className="h-9 rounded-[6px]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="task-status" className="text-xs font-semibold">
              Status Tugas
            </Label>
            <Select
              name="status"
              value={form.status}
              onValueChange={(val) => setForm((prev) => ({ ...prev, status: val }))}
            >
              <SelectTrigger
                id="task-status"
                className="h-9 w-full rounded-[6px] data-[size=default]:h-9"
              >
                <SelectValue placeholder="Pilih Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="task-description" className="text-xs font-semibold">
              Deskripsi Tugas (Opsional)
            </Label>
            <Textarea
              id="task-description"
              name="description"
              rows={4}
              maxLength={2000}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Rincian ruang lingkup pekerjaan atau target keluaran..."
              className="rounded-[6px]"
            />
          </div>
        </form>
      </FormSheet>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deletingTask)}
        onOpenChange={(open) => {
          if (!open && !deleteLoading) setDeletingTask(null);
        }}
        title="Hapus Tugas?"
        description={
          deletingTask ? (
            <>
              Tugas <span className="font-medium text-foreground">{deletingTask.title}</span> akan
              dihapus dari perencanaan.
              {Number(deletingTask.assignments_count || 0) > 0 && (
                <span className="mt-2 block rounded-[6px] border border-warning-border bg-warning-subtle px-3 py-2 text-xs text-warning">
                  Perhatian: Tugas ini memiliki {deletingTask.assignments_count} penugasan terkait.
                  Penghapusan akan ditolak jika terdapat penugasan aktif atau catatan work log.
                </span>
              )}
            </>
          ) : undefined
        }
        confirmLabel="Hapus Tugas"
        cancelLabel="Batal"
        variant="destructive"
        loading={deleteLoading}
        onConfirm={handleConfirmDelete}
      />
    </AppShell>
  );
}
