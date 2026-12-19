import { toISODateLocal } from '@/lib/format';

export const ALL_VALUE = '__all__';
export const NONE_ASSIGNMENT_VALUE = '__none__';

export const ASSIGNMENT_STATUS_META = {
  assigned: { label: 'Ditugaskan', tone: 'info' },
  in_progress: { label: 'Dikerjakan', tone: 'warning' },
  completed: { label: 'Selesai', tone: 'success' },
};

export const INITIAL_WORK_LOG_SUMMARY = {
  total_logs: 0,
  total_hours_spent: 0,
  current_week_hours: 0,
  total_estimated_hours: 0,
  total_linked_actual_hours: 0,
  overall_realization_rate: 0,
  overtime_days_count: 0,
};

export function getRealizationMeta(rate, actualHours, estimatedHours) {
  if (!estimatedHours || estimatedHours <= 0) {
    return {
      tone: 'neutral',
      indicatorClass: '',
      label: 'Tanpa estimasi',
      width: 0,
    };
  }
  if (actualHours > estimatedHours) {
    return {
      tone: 'warning',
      indicatorClass: '[&_[data-slot=progress-indicator]]:bg-warning-solid',
      label: 'Melebihi estimasi. Perlu peninjauan',
      width: 100,
    };
  }
  if (rate >= 75) {
    return {
      tone: 'success',
      indicatorClass: '[&_[data-slot=progress-indicator]]:bg-success-solid',
      label: 'Progres sesuai estimasi',
      width: Math.min(100, Math.max(0, rate)),
    };
  }
  return {
    tone: 'info',
    indicatorClass: '',
    label: 'Dalam pengerjaan',
    width: Math.min(100, Math.max(0, rate)),
  };
}

export function getWeekCardMeta(weekHours) {
  if (weekHours >= 55) {
    return {
      tone: 'danger',
      label: '≥ 55j · Evaluasi PP 35/2021',
    };
  }
  if (weekHours > 40) {
    return {
      tone: 'warning',
      label: '> 40j · Perlu perhatian',
    };
  }
  return {
    tone: 'success',
    label: 'Batas sehat (≤ 40j)',
  };
}

export function emptyWorkLogForm(defaultEmployeeId = '', defaultAssignmentId = '') {
  return {
    employee_id: defaultEmployeeId ? String(defaultEmployeeId) : '',
    task_assignment_id: defaultAssignmentId ? String(defaultAssignmentId) : '',
    work_date: toISODateLocal(),
    hours_spent: '2',
    activity_description: '',
  };
}
