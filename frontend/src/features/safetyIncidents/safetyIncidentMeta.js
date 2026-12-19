import { toISODateLocal } from '@/lib/format';

export const ALL_VALUE = '__all__';
export const AUTO_DEPARTMENT_VALUE = '__auto__';

export const DEFAULT_SUMMARY = {
  total: 0,
  reported: 0,
  investigating: 0,
  resolved: 0,
  minor_count: 0,
  moderate_count: 0,
  severe_count: 0,
  resolution_rate: 100,
  severity_penalty_score: 100,
  safety_score: 100,
};

export const SEVERITY_META = {
  minor: {
    status: 'minor',
    label: 'Ringan',
    detailText: 'Insiden ringan tanpa cedera serius; memerlukan pencegahan rutin',
  },
  moderate: {
    status: 'moderate',
    label: 'Sedang',
    detailText: 'Berpotensi mengganggu operasional K3; perlu pemeriksaan teknis',
  },
  severe: {
    status: 'severe',
    label: 'Berat',
    detailText: 'Risiko keselamatan tinggi; berpengaruh pada skor K3 & wajib mitigasi segera',
  },
};

export const INCIDENT_STATUS_META = {
  reported: {
    status: 'reported',
    label: 'Dilaporkan',
    detailText: 'Laporan diterima dan menunggu verifikasi investigasi K3',
  },
  investigating: {
    status: 'investigating',
    label: 'Investigasi',
    detailText: 'Sedang dalam penelusuran akar penyebab dan langkah mitigasi',
  },
  resolved: {
    status: 'resolved',
    label: 'Selesai',
    detailText: 'Tindakan pengendalian risiko telah dilaksanakan dan selesai',
  },
};

export function getSeverityMeta(severity) {
  return SEVERITY_META[severity] || SEVERITY_META.minor;
}

export function getIncidentStatusMeta(status) {
  return INCIDENT_STATUS_META[status] || INCIDENT_STATUS_META.reported;
}

export function emptyIncidentForm(defaultDepartmentId = '') {
  return {
    incident_date: toISODateLocal(),
    location: '',
    severity: 'minor',
    department_id: defaultDepartmentId ? String(defaultDepartmentId) : '',
    description: '',
  };
}
