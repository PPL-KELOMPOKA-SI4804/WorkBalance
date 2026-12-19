import {
  Briefcase,
  ClipboardCheck,
  ClipboardList,
  Clock,
  HeartHandshake,
  Layers,
  ListChecks,
  MessageSquareWarning,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';

export const SIDEBAR_STORAGE_KEY = 'wb_sidebar_collapsed';

export const WORKSPACE_META_BY_ROLE = {
  admin: {
    title: 'Administrasi Sistem',
    icon: ShieldCheck,
  },
  manager: {
    title: 'Ruang Kerja Manajer',
    icon: Layers,
  },
  employee: {
    title: 'Ruang Kerja Pegawai',
    icon: Briefcase,
  },
};

export const QUICK_CREATE_BY_ROLE = {
  admin: [
    {
      label: 'Tugas Baru',
      description: 'Tambah katalog tugas dan estimasi jam',
      to: '/admin/tasks',
      icon: ClipboardList,
    },
    {
      label: 'Penugasan Baru',
      description: 'Distribusikan beban tugas ke pegawai',
      to: '/admin/task-assignments',
      icon: ClipboardCheck,
    },
    {
      label: 'Tindak Lanjut',
      description: 'Catat rencana aksi dan tenggat PIC',
      to: '/admin/improvement-actions',
      icon: ListChecks,
    },
    {
      label: 'Tambah Pegawai',
      description: 'Kelola direktori dan profil pegawai',
      to: '/admin/employees',
      icon: Users,
    },
    {
      label: 'Lapor Insiden K3',
      description: 'Catat laporan keselamatan kerja',
      to: '/admin/safety-incidents',
      icon: ShieldAlert,
    },
  ],
  manager: [
    {
      label: 'Tugas Baru',
      description: 'Tambah katalog tugas dan estimasi jam',
      to: '/manager/tasks',
      icon: ClipboardList,
    },
    {
      label: 'Penugasan Baru',
      description: 'Distribusikan beban tugas ke tim',
      to: '/manager/task-assignments',
      icon: ClipboardCheck,
    },
    {
      label: 'Tindak Lanjut',
      description: 'Buat rencana tindak lanjut departemen',
      to: '/manager/improvement-actions',
      icon: ListChecks,
    },
    {
      label: 'Lapor Masalah Kerja',
      description: 'Sampaikan kendala kondisi kerja tim',
      to: '/manager/workplace-issues',
      icon: MessageSquareWarning,
    },
    {
      label: 'Lapor Insiden K3',
      description: 'Catat insiden keselamatan kerja',
      to: '/manager/safety-incidents',
      icon: ShieldAlert,
    },
  ],
  employee: [
    {
      label: 'Catat Log Kerja',
      description: 'Laporkan jam kerja harian dan lembur',
      to: '/employee/work-logs',
      icon: Clock,
    },
    {
      label: 'Isi Survei Kondisi Kerja',
      description: 'Survei kesejahteraan anonim (NFR-02)',
      to: '/employee/surveys',
      icon: HeartHandshake,
    },
    {
      label: 'Lapor Masalah Kerja',
      description: 'Sampaikan kendala beban atau fasilitas',
      to: '/employee/workplace-issues',
      icon: MessageSquareWarning,
    },
    {
      label: 'Lapor Insiden K3',
      description: 'Laporkan kejadian keselamatan kerja',
      to: '/employee/safety-incidents',
      icon: ShieldAlert,
    },
  ],
};

export function readInitialCollapsed() {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeCollapsedPreference(next) {
  try {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
  } catch {
    // Ignore storage errors in restricted contexts
  }
}
