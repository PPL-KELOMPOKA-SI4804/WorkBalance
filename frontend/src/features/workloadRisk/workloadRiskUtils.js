export const ALL_VALUE = '__all__';

export const SUB_CHART_CONFIG = {
  score: { label: 'Skor Sub-Indikator', color: 'var(--ds-chart-brand)' },
};

export function formatNumber(val, digits = 1) {
  return Number(val || 0).toFixed(digits);
}

export function getScoreBarFill(score) {
  const num = Number(score || 0);
  if (num >= 70) return 'var(--ds-chart-red-bold)';
  if (num >= 40) return 'var(--ds-chart-orange-bold)';
  return 'var(--ds-chart-green-bold)';
}

export function buildSubIndicatorBars(summary, thresholds) {
  return [
    {
      key: 'weekly_hours',
      shortLabel: 'Waktu Kerja',
      label: 'Waktu Kerja Mingguan',
      score: Number(Number(summary.avg_weekly_hours_score || 0).toFixed(1)),
      hint: `Ambang ${thresholds.normal_weekly_hours_threshold ?? 40}j - ${
        thresholds.critical_weekly_hours_threshold ?? 55
      }j`,
    },
    {
      key: 'overtime',
      shortLabel: 'Lembur',
      label: 'Lembur',
      score: Number(Number(summary.avg_overtime_score || 0).toFixed(1)),
      hint: `Batas ${thresholds.max_daily_overtime_hours ?? 4}j/hari · ${
        thresholds.max_weekly_overtime_hours ?? 18
      }j/minggu`,
    },
    {
      key: 'task_load',
      shortLabel: 'Beban Tugas',
      label: 'Beban Tugas vs Kapasitas',
      score: Number(Number(summary.avg_task_load_score || 0).toFixed(1)),
      hint: `Rasio ${thresholds.task_load_safe_ratio ?? 1.0} - ${
        thresholds.task_load_max_ratio ?? 1.5
      } kapasitas efektif`,
    },
    {
      key: 'deadline_pressure',
      shortLabel: 'Tenggat',
      label: 'Tekanan Tenggat',
      score: Number(Number(summary.avg_deadline_pressure_score || 0).toFixed(1)),
      hint: `Tugas jatuh tempo ≤ ${thresholds.deadline_window_days ?? 7} hari`,
    },
  ];
}

export function buildDetailSubIndicators(selectedRisk) {
  const metrics = selectedRisk.metrics || {};
  return [
    {
      label: 'Waktu Kerja Mingguan',
      score: selectedRisk.weekly_hours_score,
      note: `${formatNumber(metrics.weekly_hours_total, 1)}j tercatat (normal <= 40j · kritis >= 55j)`,
    },
    {
      label: 'Lembur',
      score: selectedRisk.overtime_score,
      note: `${formatNumber(metrics.overtime_hours_total, 1)}j · ${
        metrics.overtime_days_count ?? 0
      } hari (${
        metrics.overtime_source === 'approved_overtimes'
          ? 'lembur disetujui'
          : `log > ${metrics.normal_daily_hours ?? 8}j/hr`
      })`,
    },
    {
      label: 'Beban Tugas vs Kapasitas',
      score: selectedRisk.task_load_score,
      note: `Estimasi ${formatNumber(
        metrics.active_estimated_hours,
        1
      )}j / kapasitas ${formatNumber(metrics.available_capacity_hours, 1)}j`,
    },
    {
      label: 'Tekanan Tenggat',
      score: selectedRisk.deadline_pressure_score,
      note: `${metrics.urgent_assignments_count ?? 0} dari ${
        metrics.active_assignments_count ?? 0
      } tugas jatuh tempo <= 7h`,
    },
  ];
}
