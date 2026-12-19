import { parseISODateLocal, toISODateLocal } from '@/lib/format';

export const ALL_VALUE = '__all__';

export const DEFAULT_CATEGORY_SUGGESTIONS = [
  'Teknis & Rekayasa',
  'Keselamatan & K3',
  'Kepemimpinan & Manajemen',
  'Kesejahteraan & Produktivitas',
];

export const DEFAULT_TRAINING_SUMMARY = {
  total: 0,
  upcoming: 0,
  ongoing: 0,
  ended: 0,
  total_duration_hours: 0,
  total_participations: 0,
};

export const DEFAULT_PARTICIPATION_SUMMARY = {
  total: 0,
  enrolled: 0,
  completed: 0,
  dropped: 0,
  trained_employees_count: 0,
  training_coverage_rate: 0,
};

export const PARTICIPATION_STATUS_META = {
  enrolled: { status: 'enrolled', tone: 'info', label: 'Terdaftar' },
  completed: { status: 'completed', tone: 'success', label: 'Lulus' },
  dropped: { status: 'cancelled', tone: 'danger', label: 'Batal / Mundur' },
};

export const TRAINING_DETAIL_PARTICIPATION_META = {
  enrolled: { status: 'enrolled', label: 'Terdaftar' },
  completed: { status: 'completed', label: 'Selesai' },
  dropped: { tone: 'danger', label: 'Berhenti' },
};

export function getParticipationStatusMeta(status) {
  return PARTICIPATION_STATUS_META[status] || PARTICIPATION_STATUS_META.enrolled;
}

export function getScheduleMeta(startDateStr, endDateStr) {
  const start = parseISODateLocal(startDateStr);
  const end = parseISODateLocal(endDateStr);
  if (!start || !end) {
    return { label: 'Terjadwal', tone: 'neutral' };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (today < start) {
    return { label: 'Akan Datang', tone: 'info' };
  }

  if (today > end) {
    return { label: 'Selesai', tone: 'neutral' };
  }

  return { label: 'Sedang Berjalan', tone: 'success' };
}

export function emptyTrainingForm() {
  const start = new Date();
  start.setDate(start.getDate() + 7);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);

  return {
    title: '',
    category: 'Teknis & Rekayasa',
    provider: '',
    duration_hours: '8',
    start_date: toISODateLocal(start),
    end_date: toISODateLocal(end),
  };
}

export function emptyParticipationForm(trainings = [], employees = []) {
  return {
    training_id: trainings[0]?.id ? String(trainings[0].id) : '',
    employee_id: employees[0]?.id ? String(employees[0].id) : '',
    status: 'enrolled',
    completion_date: toISODateLocal(),
  };
}
