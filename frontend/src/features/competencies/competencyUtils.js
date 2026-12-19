import { toISODateLocal } from '@/lib/format';

export const ALL_VALUE = '__all__';

export const LEVEL_OPTIONS = [
  { value: '1', label: '1 - Dasar' },
  { value: '2', label: '2 - Berkembang' },
  { value: '3', label: '3 - Kompeten' },
  { value: '4', label: '4 - Mahir' },
  { value: '5', label: '5 - Ahli' },
];

export const SUGGESTED_CATEGORIES = [
  'Teknis',
  'Kepemimpinan',
  'Operasional',
  'Kepatuhan',
  'Analitik',
  'Komunikasi',
];

export const DEFAULT_COMPETENCY_SUMMARY = {
  total: 0,
  met_count: 0,
  gap_count: 0,
  critical_gap_count: 0,
  below_target_count: 0,
  target_achievement_rate: 0,
  average_current_level: 0,
  average_target_level: 0,
  average_gap: 0,
  assessed_employees_count: 0,
};

export function computeGapMetrics(currentLevel, targetLevel) {
  const current = Number(currentLevel) || 0;
  const target = Number(targetLevel) || 0;
  const gap = Math.max(0, target - current);
  const attainmentRate =
    target > 0 ? Math.min(100, Math.round((current / target) * 1000) / 10) : 100;
  const gapStatus = gap === 0 ? 'met' : gap === 1 ? 'gap' : 'critical_gap';
  return { current, target, gap, attainmentRate, gapStatus, needsTraining: gap > 0 };
}

export function getProgressBarClass(gapStatus) {
  if (gapStatus === 'met') return 'bg-success-solid';
  if (gapStatus === 'gap') return 'bg-warning-solid';
  return 'bg-danger-solid';
}

export function emptyAssessmentForm(
  competencies = [],
  employees = [],
  isEmployeeMode = false
) {
  return {
    employee_id: !isEmployeeMode && employees[0]?.id ? String(employees[0].id) : '',
    competency_id: competencies[0]?.id ? String(competencies[0].id) : '',
    current_level: '3',
    target_level: '4',
    last_assessed_at: toISODateLocal(),
  };
}

export function emptyCatalogForm() {
  return {
    name: '',
    category: 'Teknis',
    description: '',
  };
}
