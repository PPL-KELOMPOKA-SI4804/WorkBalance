import { getDeadlineIndicator, toISODateLocal } from '@/lib/format';

export const ALL_VALUE = '__all__';

export const TASK_KANBAN_COLUMNS = [
  { id: 'open', label: 'Open', tone: 'info', emptyLabel: 'Belum ada tugas Open' },
  {
    id: 'in_progress',
    label: 'In Progress',
    tone: 'warning',
    emptyLabel: 'Belum ada tugas berjalan',
  },
  { id: 'completed', label: 'Completed', tone: 'success', emptyLabel: 'Belum ada tugas selesai' },
  {
    id: 'cancelled',
    label: 'Cancelled',
    tone: 'danger',
    emptyLabel: 'Tidak ada tugas dibatalkan',
  },
];

export const PRIORITY_META = {
  critical: { label: 'Kritis', tone: 'danger' },
  high: { label: 'Tinggi', tone: 'warning' },
  medium: { label: 'Sedang', tone: 'info' },
  low: { label: 'Rendah', tone: 'neutral' },
};

export const TASK_STATUS_META = {
  open: { label: 'Open', tone: 'info' },
  in_progress: { label: 'In Progress', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
};

export const ASSIGNMENT_STATUS_META = {
  assigned: { label: 'Assigned', tone: 'info' },
  in_progress: { label: 'In Progress', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
};

export const INITIAL_TASK_SUMMARY = {
  total: 0,
  active: 0,
  completed: 0,
  total_active_estimated_hours: 0,
  deadline_pressure_count: 0,
};

/**
 * Adapts the shared getDeadlineIndicator metadata from @/lib/format
 * to StatusBadge / KanbanBoard props ({ text, tone, className }).
 */
export function getTaskDeadlineBadge(dueDateStr, status) {
  const hint = getDeadlineIndicator(dueDateStr, status);
  if (!hint) return null;
  const isDanger = hint.className.includes('danger');
  return {
    text: hint.label,
    tone: isDanger ? 'danger' : 'warning',
    className: hint.className,
  };
}

export function emptyTaskForm(departments = []) {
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
