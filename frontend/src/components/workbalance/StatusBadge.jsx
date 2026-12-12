import { cn } from '@/lib/utils';

const TONE_CLASSES = {
  success: {
    subtle: 'border-success-border bg-success-subtle text-success',
    bold: 'border-transparent bg-[var(--ds-background-success-bold)] text-[var(--ds-text-inverse)]',
    dot: 'bg-success-solid',
  },
  warning: {
    subtle: 'border-warning-border bg-warning-subtle text-warning',
    bold: 'border-transparent bg-[var(--ds-background-warning-bold)] text-[var(--ds-text-warning-inverse)]',
    dot: 'bg-warning-solid',
  },
  danger: {
    subtle: 'border-danger-border bg-danger-subtle text-danger',
    bold: 'border-transparent bg-[var(--ds-background-danger-bold)] text-[var(--ds-text-inverse)]',
    dot: 'bg-danger-solid',
  },
  info: {
    subtle: 'border-info-border bg-info-subtle text-info',
    bold: 'border-transparent bg-[var(--ds-background-information-bold)] text-[var(--ds-text-inverse)]',
    dot: 'bg-info-solid',
  },
  discovery: {
    subtle: 'border-discovery-border bg-discovery-subtle text-discovery',
    bold: 'border-transparent bg-[var(--ds-background-discovery-bold)] text-[var(--ds-text-inverse)]',
    dot: 'bg-discovery-solid',
  },
  neutral: {
    subtle: 'border-border bg-secondary text-foreground',
    bold: 'border-transparent bg-[var(--ds-background-neutral-bold)] text-[var(--ds-text-inverse)]',
    dot: 'bg-muted-foreground',
  },
};

const STATUS_PRESETS = {
  // Workload Risk
  low: { label: 'Risiko Rendah', tone: 'success' },
  medium: { label: 'Risiko Sedang', tone: 'warning' },
  high: { label: 'Risiko Tinggi', tone: 'danger' },
  override: { label: 'Override PP 35', tone: 'danger' },

  // Decent Work Score
  good: { label: 'Baik', tone: 'success' },
  needs_attention: { label: 'Perlu Perhatian', tone: 'warning' },
  action_priority: { label: 'Prioritas Tindakan', tone: 'danger' },

  // Competency Gap
  met: { label: 'Mencapai Target', tone: 'success' },
  gap: { label: 'Perlu Pengembangan', tone: 'warning' },
  critical_gap: { label: 'Prioritas Pelatihan', tone: 'danger' },

  // Workflow & Approvals
  approved: { label: 'Disetujui', tone: 'success' },
  completed: { label: 'Selesai', tone: 'success' },
  resolved: { label: 'Selesai', tone: 'success' },
  active: { label: 'Aktif', tone: 'success' },

  pending: { label: 'Menunggu', tone: 'warning' },
  in_progress: { label: 'Ditangani', tone: 'warning' },

  open: { label: 'Terbuka', tone: 'info' },
  assigned: { label: 'Ditugaskan', tone: 'info' },
  enrolled: { label: 'Terdaftar', tone: 'info' },
  planned: { label: 'Direncanakan', tone: 'info' },
  todo: { label: 'Belum Mulai', tone: 'info' },

  rejected: { label: 'Ditolak', tone: 'danger' },
  cancelled: { label: 'Dibatalkan', tone: 'neutral' },
  inactive: { label: 'Nonaktif', tone: 'neutral' },

  // Safety Incidents (K3)
  reported: { label: 'Dilaporkan', tone: 'info' },
  investigating: { label: 'Investigasi', tone: 'warning' },
  minor: { label: 'Ringan', tone: 'info' },
  moderate: { label: 'Sedang', tone: 'warning' },
  severe: { label: 'Kritis', tone: 'danger' },

  // Analytics Trend Direction
  improving: { label: 'Membaik', tone: 'success' },
  stable: { label: 'Stabil', tone: 'info' },
  declining: { label: 'Perlu Perhatian', tone: 'warning' },

  // Recommendations & Action Monitoring
  critical: { label: 'Kritis', tone: 'danger' },
  adopted: { label: 'Diadopsi', tone: 'success' },
  not_adopted: { label: 'Belum Diadopsi', tone: 'warning' },
  recommendation: { label: 'Rekomendasi', tone: 'discovery' },
  survey: { label: 'Survei', tone: 'discovery' },
};

export function StatusBadge({
  status,
  tone,
  label,
  appearance = 'subtle',
  isBold = false,
  showDot = false,
  className,
}) {
  const key = typeof status === 'string' ? status.toLowerCase() : '';
  const preset = STATUS_PRESETS[key];
  const resolvedTone = tone || preset?.tone || 'neutral';
  const resolvedLabel = label || preset?.label || status || '-';
  const resolvedAppearance = appearance === 'bold' || isBold ? 'bold' : 'subtle';
  const styles = TONE_CLASSES[resolvedTone] || TONE_CLASSES.neutral;

  return (
    <span
      data-slot="status-badge"
      data-tone={resolvedTone}
      data-appearance={resolvedAppearance}
      className={cn(
        'inline-flex items-center gap-1 rounded-[3px] border px-1.5 py-0.5 text-[11px] leading-4 font-bold uppercase tracking-[0.02em] whitespace-nowrap tabular-nums select-none',
        styles[resolvedAppearance],
        className
      )}
    >
      {showDot && (
        <span
          aria-hidden="true"
          className={cn(
            'size-1.5 shrink-0 rounded-full',
            resolvedAppearance === 'bold' ? 'bg-current' : styles.dot
          )}
        />
      )}
      <span>{resolvedLabel}</span>
    </span>
  );
}
