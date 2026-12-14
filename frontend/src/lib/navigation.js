import {
  Activity,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  FileText,
  GraduationCap,
  HeartHandshake,
  Layers,
  LayoutGrid,
  ListChecks,
  MessageSquareWarning,
  ShieldAlert,
  Sparkles,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';

export const ROLE_LABELS = {
  admin: 'Admin',
  manager: 'Manajer',
  employee: 'Pegawai',
};

export const ROLE_TONES = {
  admin: 'info',
  manager: 'success',
  employee: 'warning',
};

export function getInitials(name, email) {
  const source = name || email || 'WB';
  const parts = source.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export const DASHBOARD_ITEM_BY_ROLE = {
  admin: {
    label: 'Dashboard',
    commandLabel: 'Kondisi Kerja Tim',
    to: '/admin/dashboard',
    icon: LayoutGrid,
    keywords: 'dashboard beranda ringkasan kpi decent work kondisi kerja tim',
  },
  manager: {
    label: 'Dashboard',
    commandLabel: 'Kondisi Kerja Tim',
    to: '/manager/dashboard',
    icon: LayoutGrid,
    keywords: 'dashboard beranda tim kpi decent work kondisi kerja',
  },
  employee: {
    label: 'Beranda',
    commandLabel: 'Beranda Pegawai',
    to: '/employee/dashboard',
    icon: LayoutGrid,
    keywords: 'beranda dashboard profil ringkasan pegawai',
  },
};

export const NAV_GROUPS_BY_ROLE = {
  admin: [
    {
      id: 'analytics',
      label: 'Analitik',
      icon: Activity,
      items: [
        {
          label: 'Risiko Beban Kerja',
          to: '/admin/workload-risk',
          icon: Activity,
          keywords: 'workload risk lembur pp 35',
        },
        {
          label: 'Tren Analitik',
          to: '/admin/analytics-trends',
          icon: TrendingUp,
          keywords: 'tren trend analitik perbandingan departemen periode decent work workload',
        },
        {
          label: 'Laporan',
          to: '/admin/reports',
          icon: FileText,
          keywords: 'laporan report ekspor csv pdf kondisi kerja periodik',
        },
        {
          label: 'Rekomendasi',
          to: '/admin/recommendations',
          icon: Sparkles,
          keywords: 'rekomendasi tindakan aturan deterministik prioritas redistribusi pelatihan',
        },
        {
          label: 'Tindak Lanjut',
          to: '/admin/improvement-actions',
          icon: ListChecks,
          keywords: 'tindak lanjut improvement action pic tenggat audit nfr-08',
        },
      ],
    },
    {
      id: 'operations',
      label: 'Operasional',
      icon: Briefcase,
      items: [
        {
          label: 'Tugas',
          to: '/admin/tasks',
          icon: ClipboardList,
          keywords: 'task manajemen tugas estimasi prioritas',
        },
        {
          label: 'Penugasan',
          to: '/admin/task-assignments',
          icon: ClipboardCheck,
          keywords: 'assignment distribusi tenggat',
        },
        {
          label: 'Log Kerja',
          to: '/admin/work-logs',
          icon: Clock,
          keywords: 'work log catatan waktu jam harian',
        },
      ],
    },
    {
      id: 'wellbeing',
      label: 'Kesejahteraan',
      icon: HeartHandshake,
      items: [
        {
          label: 'Survei',
          to: '/admin/surveys',
          icon: HeartHandshake,
          keywords: 'survey wellbeing agregasi kondisi kerja',
        },
        {
          label: 'Masalah & K3',
          to: '/admin/workplace-issues',
          icon: MessageSquareWarning,
          keywords: 'k3 insiden permasalahan kerja laporan',
        },
        {
          label: 'Insiden K3',
          to: '/admin/safety-incidents',
          icon: ShieldAlert,
          keywords: 'k3 safety insiden keselamatan kerja kecelakaan mitigasi',
        },
        {
          label: 'Pelatihan',
          to: '/admin/trainings',
          icon: GraduationCap,
          keywords: 'training katalog kursus kompetensi',
        },
        {
          label: 'Partisipasi',
          to: '/admin/training-participations',
          icon: Award,
          keywords: 'keikutsertaan sertifikasi pelatihan',
        },
        {
          label: 'Kompetensi',
          to: '/admin/competencies',
          icon: Target,
          keywords: 'kompetensi skill keterampilan target level gap pengembangan',
        },
      ],
    },
    {
      id: 'organization',
      label: 'Organisasi',
      icon: Users,
      items: [
        {
          label: 'Pegawai',
          to: '/admin/employees',
          icon: Users,
          keywords: 'employee karyawan kepegawaian master',
        },
        {
          label: 'Departemen',
          to: '/admin/departments',
          icon: Building2,
          keywords: 'department divisi struktur',
        },
        {
          label: 'Jabatan',
          to: '/admin/positions',
          icon: Layers,
          keywords: 'position jabatan posisi level struktur',
        },
      ],
    },
  ],
  manager: [
    {
      id: 'analytics',
      label: 'Analitik',
      icon: Activity,
      items: [
        {
          label: 'Risiko Beban Kerja',
          to: '/manager/workload-risk',
          icon: Activity,
          keywords: 'workload risk lembur pp 35',
        },
        {
          label: 'Tren Analitik',
          to: '/manager/analytics-trends',
          icon: TrendingUp,
          keywords: 'tren trend analitik perbandingan departemen periode decent work workload',
        },
        {
          label: 'Laporan',
          to: '/manager/reports',
          icon: FileText,
          keywords: 'laporan report ekspor csv pdf kondisi kerja periodik',
        },
        {
          label: 'Rekomendasi',
          to: '/manager/recommendations',
          icon: Sparkles,
          keywords: 'rekomendasi tindakan aturan deterministik prioritas redistribusi pelatihan',
        },
        {
          label: 'Tindak Lanjut',
          to: '/manager/improvement-actions',
          icon: ListChecks,
          keywords: 'tindak lanjut improvement action pic tenggat audit nfr-08',
        },
      ],
    },
    {
      id: 'operations',
      label: 'Operasional',
      icon: Briefcase,
      items: [
        {
          label: 'Tugas',
          to: '/manager/tasks',
          icon: ClipboardList,
          keywords: 'task manajemen tugas estimasi prioritas',
        },
        {
          label: 'Penugasan',
          to: '/manager/task-assignments',
          icon: ClipboardCheck,
          keywords: 'assignment distribusi tenggat',
        },
        {
          label: 'Log Kerja',
          to: '/manager/work-logs',
          icon: Clock,
          keywords: 'work log catatan waktu jam harian',
        },
      ],
    },
    {
      id: 'wellbeing',
      label: 'Kesejahteraan',
      icon: HeartHandshake,
      items: [
        {
          label: 'Survei',
          to: '/manager/surveys',
          icon: HeartHandshake,
          keywords: 'survey wellbeing agregasi departemen',
        },
        {
          label: 'Masalah & K3',
          to: '/manager/workplace-issues',
          icon: MessageSquareWarning,
          keywords: 'k3 insiden permasalahan kerja',
        },
        {
          label: 'Insiden K3',
          to: '/manager/safety-incidents',
          icon: ShieldAlert,
          keywords: 'k3 safety insiden keselamatan kerja kecelakaan mitigasi',
        },
        {
          label: 'Pelatihan',
          to: '/manager/trainings',
          icon: GraduationCap,
          keywords: 'training katalog kursus',
        },
        {
          label: 'Partisipasi',
          to: '/manager/training-participations',
          icon: Award,
          keywords: 'keikutsertaan pelatihan tim',
        },
        {
          label: 'Kompetensi',
          to: '/manager/competencies',
          icon: Target,
          keywords: 'kompetensi skill keterampilan target level gap pengembangan',
        },
      ],
    },
    {
      id: 'team',
      label: 'Tim',
      icon: Users,
      items: [
        {
          label: 'Direktori Tim',
          to: '/manager/employees',
          icon: Users,
          keywords: 'employee anggota pegawai tim',
        },
        {
          label: 'Departemen',
          to: '/manager/departments',
          icon: Building2,
          keywords: 'department divisi struktur',
        },
        {
          label: 'Jabatan',
          to: '/manager/positions',
          icon: Layers,
          keywords: 'position jabatan posisi level struktur',
        },
      ],
    },
  ],
  employee: [
    {
      id: 'activity',
      label: 'Aktivitas',
      icon: Briefcase,
      items: [
        {
          label: 'Risiko Saya',
          to: '/employee/workload-risk',
          icon: Activity,
          keywords: 'workload risk beban kerja pribadi',
        },
        {
          label: 'Tugas',
          to: '/employee/tasks',
          icon: ClipboardList,
          keywords: 'task daftar tugas',
        },
        {
          label: 'Penugasan',
          to: '/employee/task-assignments',
          icon: ClipboardCheck,
          keywords: 'assignment tenggat penugasan saya',
        },
        {
          label: 'Log Kerja',
          to: '/employee/work-logs',
          icon: Clock,
          keywords: 'work log catat jam waktu kerja',
        },
      ],
    },
    {
      id: 'wellbeing',
      label: 'Kesejahteraan',
      icon: HeartHandshake,
      items: [
        {
          label: 'Pelatihan',
          to: '/employee/training-participations',
          icon: Award,
          keywords: 'training pelatihan saya',
        },
        {
          label: 'Kompetensi',
          to: '/employee/competencies',
          icon: Target,
          keywords: 'kompetensi skill keterampilan target level gap pengembangan',
        },
        {
          label: 'Survei',
          to: '/employee/surveys',
          icon: HeartHandshake,
          keywords: 'survey kondisi kerja kesejahteraan',
        },
        {
          label: 'Masalah & K3',
          to: '/employee/workplace-issues',
          icon: MessageSquareWarning,
          keywords: 'lapor k3 permasalahan kerja',
        },
        {
          label: 'Insiden K3',
          to: '/employee/safety-incidents',
          icon: ShieldAlert,
          keywords: 'k3 safety insiden keselamatan kerja kecelakaan mitigasi',
        },
      ],
    },
  ],
};

export function getDashboardItemForRole(role) {
  return DASHBOARD_ITEM_BY_ROLE[role] || null;
}

export function getNavGroupsForRole(role) {
  return NAV_GROUPS_BY_ROLE[role] || [];
}

function buildManagementTabGroups(prefix, isAdmin) {
  return [
    {
      id: 'operations',
      label: 'Operasional Kerja',
      tabs: [
        {
          id: 'tasks',
          label: 'Tugas',
          to: `${prefix}/tasks`,
          matchPath: `${prefix}/tasks`,
          icon: ClipboardList,
        },
        {
          id: 'assignments',
          label: 'Penugasan',
          to: `${prefix}/task-assignments`,
          matchPath: `${prefix}/task-assignments`,
          icon: ClipboardCheck,
        },
        {
          id: 'work-logs',
          label: 'Log Kerja',
          to: `${prefix}/work-logs`,
          matchPath: `${prefix}/work-logs`,
          icon: Clock,
        },
      ],
    },
    {
      id: 'issues-safety',
      label: 'Masalah & Keselamatan K3',
      tabs: [
        {
          id: 'issues',
          label: 'Masalah Kerja',
          to: `${prefix}/workplace-issues`,
          matchPath: `${prefix}/workplace-issues`,
          icon: MessageSquareWarning,
        },
        {
          id: 'safety-incidents',
          label: 'Insiden K3',
          to: `${prefix}/safety-incidents`,
          matchPath: `${prefix}/safety-incidents`,
          icon: ShieldAlert,
        },
      ],
    },
    {
      id: 'training',
      label: 'Pelatihan',
      tabs: [
        {
          id: 'trainings',
          label: 'Katalog Pelatihan',
          to: `${prefix}/trainings`,
          matchPath: `${prefix}/trainings`,
          icon: GraduationCap,
        },
        {
          id: 'participations',
          label: 'Partisipasi Pelatihan',
          to: `${prefix}/training-participations`,
          matchPath: `${prefix}/training-participations`,
          icon: Award,
        },
      ],
    },
    {
      id: 'competencies',
      label: 'Kompetensi & Kesenjangan',
      tabs: [
        {
          id: 'assessments',
          label: 'Penilaian Pegawai',
          to: `${prefix}/competencies`,
          matchPath: `${prefix}/competencies`,
          matchTab: 'assessments',
          defaultTab: true,
          icon: Target,
        },
        {
          id: 'catalog',
          label: 'Katalog Kompetensi',
          to: `${prefix}/competencies?tab=catalog`,
          matchPath: `${prefix}/competencies`,
          matchTab: 'catalog',
          icon: BookOpen,
        },
      ],
    },
    {
      id: 'organization',
      label: isAdmin ? 'Organisasi' : 'Struktur Tim',
      tabs: [
        {
          id: 'employees',
          label: isAdmin ? 'Pegawai' : 'Direktori Tim',
          to: `${prefix}/employees`,
          matchPath: `${prefix}/employees`,
          matchTab: 'employees',
          defaultTab: true,
          icon: Users,
        },
        {
          id: 'employment-types',
          label: 'Jenis Kepegawaian',
          to: `${prefix}/employees?tab=employment-types`,
          matchPath: `${prefix}/employees`,
          matchTab: 'employment-types',
          icon: Briefcase,
        },
        {
          id: 'departments',
          label: 'Departemen',
          to: `${prefix}/departments`,
          matchPath: `${prefix}/departments`,
          icon: Building2,
        },
        {
          id: 'positions',
          label: 'Jabatan',
          to: `${prefix}/positions`,
          matchPath: `${prefix}/positions`,
          icon: Layers,
        },
      ],
    },
    {
      id: 'analytics-eval',
      label: 'Analitik & Evaluasi',
      tabs: [
        {
          id: 'workload-risk',
          label: 'Risiko Beban Kerja',
          to: `${prefix}/workload-risk`,
          matchPath: `${prefix}/workload-risk`,
          icon: Activity,
        },
        {
          id: 'trends',
          label: 'Tren Analitik',
          to: `${prefix}/analytics-trends`,
          matchPath: `${prefix}/analytics-trends`,
          icon: TrendingUp,
        },
        {
          id: 'reports',
          label: 'Laporan',
          to: `${prefix}/reports`,
          matchPath: `${prefix}/reports`,
          icon: FileText,
        },
      ],
    },
    {
      id: 'recommendations-actions',
      label: 'Rekomendasi & Tindak Lanjut',
      tabs: [
        {
          id: 'recommendations',
          label: 'Rekomendasi',
          to: `${prefix}/recommendations`,
          matchPath: `${prefix}/recommendations`,
          icon: Sparkles,
        },
        {
          id: 'improvement-actions',
          label: 'Tindak Lanjut',
          to: `${prefix}/improvement-actions`,
          matchPath: `${prefix}/improvement-actions`,
          icon: ListChecks,
        },
      ],
    },
  ];
}

export const NAV_TAB_GROUPS_BY_ROLE = {
  admin: buildManagementTabGroups('/admin', true),
  manager: buildManagementTabGroups('/manager', false),
  employee: [
    {
      id: 'operations',
      label: 'Aktivitas Kerja',
      tabs: [
        {
          id: 'tasks',
          label: 'Tugas',
          to: '/employee/tasks',
          matchPath: '/employee/tasks',
          icon: ClipboardList,
        },
        {
          id: 'assignments',
          label: 'Penugasan',
          to: '/employee/task-assignments',
          matchPath: '/employee/task-assignments',
          icon: ClipboardCheck,
        },
        {
          id: 'work-logs',
          label: 'Log Kerja',
          to: '/employee/work-logs',
          matchPath: '/employee/work-logs',
          icon: Clock,
        },
      ],
    },
    {
      id: 'issues-safety',
      label: 'Masalah & Keselamatan K3',
      tabs: [
        {
          id: 'issues',
          label: 'Masalah Kerja',
          to: '/employee/workplace-issues',
          matchPath: '/employee/workplace-issues',
          icon: MessageSquareWarning,
        },
        {
          id: 'safety-incidents',
          label: 'Insiden K3',
          to: '/employee/safety-incidents',
          matchPath: '/employee/safety-incidents',
          icon: ShieldAlert,
        },
      ],
    },
  ],
};

export function isNavTabActive(tab, pathname, search = '') {
  if (!tab || !pathname) return false;
  const targetPath = tab.matchPath || tab.to.split('?')[0];
  if (pathname !== targetPath) return false;

  if (!tab.matchTab) return true;

  const params = new URLSearchParams(search || '');
  const currentTab = params.get('tab');
  if (!currentTab) {
    return Boolean(tab.defaultTab);
  }
  return currentTab === tab.matchTab;
}

export function getNavTabGroupForLocation(role, pathname, search = '') {
  const groups = NAV_TAB_GROUPS_BY_ROLE[role];
  if (!Array.isArray(groups) || !pathname) {
    return null;
  }

  return (
    groups.find((group) =>
      group.tabs.some((tab) => isNavTabActive(tab, pathname, search))
    ) || null
  );
}
