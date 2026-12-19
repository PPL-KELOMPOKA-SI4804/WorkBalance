export const ALL_VALUE = '__all__';

export const DIMENSION_LABELS = [
  { key: 'dim_workload_score', label: 'Waktu Kerja & Beban' },
  { key: 'dim_wlb_score', label: 'Keseimbangan Kerja-Hidup' },
  { key: 'dim_compensation_score', label: 'Kelengkapan Kompensasi' },
  { key: 'dim_safety_score', label: 'Keselamatan Kerja (K3)' },
  { key: 'dim_voice_score', label: 'Suara Pekerja (Agregat NFR-02)' },
  { key: 'dim_competency_score', label: 'Pengembangan Kompetensi' },
];

export function formatDelta(val) {
  const num = Number(val || 0);
  if (num > 0) return `+${num.toFixed(1)}`;
  if (num < 0) return num.toFixed(1);
  return '0.0';
}

export function getScoreTone(score) {
  const num = Number(score || 0);
  if (num >= 75) return 'good';
  if (num >= 50) return 'needs_attention';
  return 'action_priority';
}
