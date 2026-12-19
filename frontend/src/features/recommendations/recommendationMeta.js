import { toISODateLocal } from '@/lib/format';

export const ALL_VALUE = '__all__';

export const ACTION_KANBAN_COLUMNS = [
  { id: 'planned', label: 'Direncanakan', tone: 'info', emptyLabel: 'Belum ada rencana baru' },
  { id: 'in_progress', label: 'Ditangani', tone: 'warning', emptyLabel: 'Belum ada tindakan aktif' },
  { id: 'completed', label: 'Selesai', tone: 'success', emptyLabel: 'Belum ada tindakan selesai' },
  { id: 'cancelled', label: 'Dibatalkan', tone: 'neutral', emptyLabel: 'Tidak ada tindakan dibatalkan' },
];

export const TRIGGER_FILTER_OPTIONS = [
  { value: 'workload_risk_high', label: 'Risiko Beban Tinggi' },
  { value: 'decent_work_lowest_dimension', label: 'Dimensi Terendah Decent Work' },
  { value: 'competency_gap', label: 'Kesenjangan Kompetensi' },
];

export const PRIORITY_FILTER_OPTIONS = [
  { value: 'critical', label: 'Kritis' },
  { value: 'high', label: 'Tinggi' },
  { value: 'medium', label: 'Sedang' },
  { value: 'low', label: 'Rendah' },
];

export const ADOPTION_FILTER_OPTIONS = [
  { value: '0', label: 'Belum Diadopsi' },
  { value: '1', label: 'Sudah Diadopsi' },
];

export const ACTION_STATUS_OPTIONS = [
  { value: 'planned', label: 'Direncanakan' },
  { value: 'in_progress', label: 'Ditangani' },
  { value: 'completed', label: 'Selesai' },
  { value: 'cancelled', label: 'Dibatalkan' },
];

export const INITIAL_ACTION_STATUS_OPTIONS = [
  { value: 'planned', label: 'Direncanakan' },
  { value: 'in_progress', label: 'Ditangani' },
];

export function getDefaultDueDate() {
  const dt = new Date();
  dt.setDate(dt.getDate() + 14);
  return toISODateLocal(dt);
}
