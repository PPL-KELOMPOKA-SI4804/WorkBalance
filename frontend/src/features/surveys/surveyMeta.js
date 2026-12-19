import { toApiMonth } from '@/lib/format';

export const ALL_VALUE = '__all__';

export const WLB_LIKERT_LABELS = {
  1: 'Sangat Buruk',
  2: 'Kurang Baik',
  3: 'Cukup',
  4: 'Baik',
  5: 'Sangat Seimbang',
};

export const WORKLOAD_LIKERT_LABELS = {
  1: 'Sangat Ringan',
  2: 'Terkendali',
  3: 'Sedang',
  4: 'Cukup Berat',
  5: 'Sangat Berat',
};

export function getDimensionBadgeMeta(score) {
  if (score === null || score === undefined) {
    return { status: 'inactive', tone: 'neutral', label: 'Belum ada data' };
  }
  const num = Number(score);
  if (num >= 75) {
    return { status: 'good', tone: 'success', label: `${num.toFixed(1)} · Baik` };
  }
  if (num >= 50) {
    return {
      status: 'needs_attention',
      tone: 'warning',
      label: `${num.toFixed(1)} · Perlu Perhatian`,
    };
  }
  return {
    status: 'action_priority',
    tone: 'danger',
    label: `${num.toFixed(1)} · Prioritas`,
  };
}

export function getWorkloadPerceptionMeta(score) {
  if (score === null || score === undefined) {
    return { status: 'inactive', tone: 'neutral', hint: 'Belum ada data' };
  }
  const num = Number(score);
  if (num <= 2.5) {
    return { status: 'low', tone: 'success', hint: 'Terkendali' };
  }
  if (num <= 3.5) {
    return { status: 'medium', tone: 'warning', hint: 'Sedang' };
  }
  return { status: 'high', tone: 'danger', hint: 'Perlu Perhatian' };
}

export function emptySurveyForm() {
  return {
    title: '',
    period_month: toApiMonth(new Date()),
    description: '',
    is_active: true,
  };
}

export function emptyResponseForm() {
  return {
    work_life_balance_score: 4,
    workload_perception_score: 3,
    comments: '',
  };
}
