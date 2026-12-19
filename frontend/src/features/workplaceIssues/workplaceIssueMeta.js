export const ALL_VALUE = '__all__';
export const AUTO_DEPARTMENT_VALUE = '__auto__';

export const DEFAULT_SUMMARY = {
  total: 0,
  open: 0,
  in_progress: 0,
  resolved: 0,
  resolution_rate: 0,
};

export const ISSUE_STATUS_META = {
  open: {
    status: 'open',
    label: 'Menunggu',
    detailText: 'Menunggu peninjauan oleh manajer atau HR',
  },
  in_progress: {
    status: 'in_progress',
    label: 'Ditangani',
    detailText: 'Sedang dalam proses tindak lanjut tim terkait',
  },
  resolved: {
    status: 'resolved',
    label: 'Selesai',
    detailText: 'Permasalahan telah ditindaklanjuti dan selesai',
  },
};

export const PRESET_CATEGORIES = [
  'Beban Kerja',
  'Jadwal & Lembur',
  'Fasilitas & Ergonomi',
  'Komunikasi Tim',
  'Kenyamanan & K3',
  'Lainnya',
];

export function getIssueStatusMeta(status) {
  return ISSUE_STATUS_META[status] || ISSUE_STATUS_META.open;
}

export function emptyIssueForm(defaultDepartmentId = '') {
  return {
    category: PRESET_CATEGORIES[0],
    department_id: defaultDepartmentId ? String(defaultDepartmentId) : '',
    description: '',
  };
}
