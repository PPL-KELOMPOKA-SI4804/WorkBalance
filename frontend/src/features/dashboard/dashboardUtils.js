import {
  Activity,
  Award,
  Clock,
  HeartHandshake,
  MessageSquareWarning,
} from 'lucide-react';
import { daysUntilDate, toApiDate, toISODateLocal } from '@/lib/format';

export const ALL_VALUE = '__all__';
export const NO_ASSIGNMENT_VALUE = '__none__';

export const SEVERITY_TONES = {
  high: { tone: 'danger', label: 'Prioritas Tinggi' },
  medium: { tone: 'warning', label: 'Perlu Perhatian' },
  info: { tone: 'info', label: 'Fokus Perbaikan' },
  low: { tone: 'success', label: 'Seimbang' },
};

export const DEPT_CHART_CONFIG = {
  decent_work_score: { label: 'Decent Work', color: 'var(--ds-chart-green-bold)' },
  avg_workload_risk_score: { label: 'Workload Risk', color: 'var(--ds-chart-orange-bold)' },
};

export const PRIORITY_META = {
  critical: { tone: 'danger', label: 'Kritis' },
  high: { tone: 'danger', label: 'Tinggi' },
  medium: { tone: 'warning', label: 'Sedang' },
  low: { tone: 'success', label: 'Rendah' },
};

export const DAY_NAMES_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export const EMPLOYEE_QUICK_LINKS = [
  { to: '/employee/work-logs', icon: Clock, title: 'Riwayat Log Kerja' },
  { to: '/employee/surveys', icon: HeartHandshake, title: 'Survei Kondisi Kerja' },
  { to: '/employee/workplace-issues', icon: MessageSquareWarning, title: 'Lapor Masalah & K3' },
  { to: '/employee/workload-risk', icon: Activity, title: 'Detail Risiko Saya' },
  { to: '/employee/training-participations', icon: Award, title: 'Pelatihan Saya' },
];

export function getGreetingName(user) {
  const full = user?.employee?.full_name?.trim();
  if (full) return full.split(/\s+/)[0];
  if (user?.role === 'admin') return 'Admin';
  if (user?.role === 'manager') return 'Manajer';
  return 'Tim';
}

export function getDeadlineBadge(deadlineStr, status) {
  if (!deadlineStr || status === 'completed') return null;
  const diffDays = daysUntilDate(deadlineStr);
  if (diffDays === null) return null;
  if (diffDays < 0) return { tone: 'danger', label: `Lewat ${Math.abs(diffDays)}h` };
  if (diffDays === 0) return { tone: 'warning', label: 'Hari ini' };
  if (diffDays <= 7) return { tone: 'warning', label: `H-${diffDays}` };
  return null;
}

export function buildRecentDailyChartData(workLogs = [], dailyLimit = 8) {
  const buckets = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const iso = toISODateLocal(d);
    buckets.push({
      iso,
      label: `${DAY_NAMES_ID[d.getDay()]} ${String(d.getDate()).padStart(2, '0')}`,
      total: 0,
    });
  }

  const byIso = new Map(buckets.map((b) => [b.iso, b]));
  for (const log of workLogs) {
    const key = toApiDate(log.work_date);
    const bucket = byIso.get(key);
    if (bucket) {
      bucket.total += Number(log.hours_spent || 0);
    }
  }

  return buckets.map((b) => {
    const normal = Math.min(b.total, dailyLimit);
    const overtime = Math.max(0, b.total - dailyLimit);
    return {
      label: b.label,
      normal_hours: Number(normal.toFixed(2)),
      overtime_hours: Number(overtime.toFixed(2)),
    };
  });
}
