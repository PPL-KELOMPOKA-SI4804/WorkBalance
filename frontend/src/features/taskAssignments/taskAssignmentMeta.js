import { getDeadlineIndicator, toApiDate, toISODateLocal } from '@/lib/format';

export const ALL_VALUE = '__all__';

export const ASSIGNMENT_KANBAN_COLUMNS = [
  { id: 'assigned', label: 'Assigned', tone: 'info', emptyLabel: 'Belum ada penugasan baru' },
  {
    id: 'in_progress',
    label: 'In Progress',
    tone: 'warning',
    emptyLabel: 'Belum ada penugasan berjalan',
  },
  { id: 'completed', label: 'Completed', tone: 'success', emptyLabel: 'Belum ada penugasan selesai' },
];

export const ASSIGNMENT_STATUS_META = {
  assigned: { label: 'Assigned', tone: 'info' },
  in_progress: { label: 'In Progress', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
};

export const PRIORITY_META = {
  critical: { label: 'Kritis', tone: 'danger' },
  high: { label: 'Tinggi', tone: 'warning' },
  medium: { label: 'Sedang', tone: 'info' },
  low: { label: 'Rendah', tone: 'neutral' },
};

export const INITIAL_ASSIGNMENT_SUMMARY = {
  total: 0,
  active: 0,
  completed: 0,
  total_active_assigned_hours: 0,
  deadline_pressure_count: 0,
  overloaded_employees_count: 0,
};

/**
 * Adapts the shared getDeadlineIndicator metadata from @/lib/format
 * to StatusBadge / KanbanBoard props ({ text, tone, className }).
 */
export function getAssignmentDeadlineBadge(deadlineStr, status) {
  const hint = getDeadlineIndicator(deadlineStr, status);
  if (!hint) return null;
  const isDanger = hint.className.includes('danger');
  return {
    text: hint.label,
    tone: isDanger ? 'danger' : 'warning',
    className: hint.className,
  };
}

export function emptyAssignmentForm(tasks = [], employees = []) {
  const assignableTasks = tasks.filter((t) => t.status !== 'cancelled');
  const firstTask = assignableTasks[0] || tasks[0];
  const fallbackDate = new Date();
  fallbackDate.setDate(fallbackDate.getDate() + 7);
  const defaultDeadline = firstTask?.due_date
    ? toApiDate(firstTask.due_date)
    : toISODateLocal(fallbackDate);

  return {
    task_id: firstTask?.id ? String(firstTask.id) : '',
    employee_id: employees[0]?.id ? String(employees[0].id) : '',
    deadline: defaultDeadline,
    status: 'assigned',
  };
}
