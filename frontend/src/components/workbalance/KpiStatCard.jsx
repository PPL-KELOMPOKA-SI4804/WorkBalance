import { cn } from '@/lib/utils';
import { Progress } from '@/components/ui/progress';
import { AnimatedNumber } from './AnimatedNumber';
import { StatusBadge } from './StatusBadge';

const TONE_ACCENT_BORDER = {
  success: 'border-l-[3px] border-l-[var(--ds-border-success)]',
  warning: 'border-l-[3px] border-l-[var(--ds-border-warning)]',
  danger: 'border-l-[3px] border-l-[var(--ds-border-danger)]',
  info: 'border-l-[3px] border-l-[var(--ds-border-information)]',
  discovery: 'border-l-[3px] border-l-[var(--ds-border-discovery)]',
};

const STATUS_TO_TONE = {
  low: 'success',
  good: 'success',
  met: 'success',
  approved: 'success',
  completed: 'success',
  resolved: 'success',
  active: 'success',
  improving: 'success',
  adopted: 'success',

  medium: 'warning',
  needs_attention: 'warning',
  gap: 'warning',
  pending: 'warning',
  in_progress: 'warning',
  investigating: 'warning',
  moderate: 'warning',
  declining: 'warning',
  not_adopted: 'warning',

  high: 'danger',
  override: 'danger',
  action_priority: 'danger',
  critical_gap: 'danger',
  rejected: 'danger',
  severe: 'danger',
  critical: 'danger',

  open: 'info',
  assigned: 'info',
  enrolled: 'info',
  planned: 'info',
  todo: 'info',
  reported: 'info',
  minor: 'info',
  stable: 'info',

  recommendation: 'discovery',
  survey: 'discovery',
};

export function KpiStatCard({
  label,
  value,
  unit,
  icon: Icon,
  status,
  statusTone,
  statusLabel,
  hint,
  progress,
  className,
}) {
  const statusKey = typeof status === 'string' ? status.toLowerCase() : '';
  const resolvedTone = statusTone || STATUS_TO_TONE[statusKey];
  const accentBorderClass = resolvedTone ? TONE_ACCENT_BORDER[resolvedTone] || '' : '';

  return (
    <div
      data-slot="kpi-stat-card"
      className={cn(
        'group flex flex-col justify-between gap-3 rounded-[8px] border border-border bg-[var(--ds-surface-raised)] p-4 shadow-[var(--ds-shadow-raised)] transition-colors duration-150 hover:bg-[var(--ds-surface-raised-hovered)]',
        accentBorderClass,
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground transition-colors group-hover:text-foreground text-balance">
          {label}
        </span>
        {Icon && (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-[6px] bg-secondary text-[var(--ds-icon-subtle)] transition-colors duration-150 group-hover:bg-[var(--ds-background-selected)] group-hover:text-[var(--ds-icon-selected)]">
            <Icon aria-hidden="true" className="size-4" />
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-baseline gap-1.5">
        <AnimatedNumber
          value={value}
          className="text-[26px] leading-none font-bold tracking-[-0.025em] text-foreground tabular-nums"
        />
        {unit && (
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {unit}
          </span>
        )}
      </div>

      {typeof progress === 'number' && (
        <Progress
          value={Math.min(100, Math.max(0, progress))}
          className="h-1.5"
        />
      )}

      {(status || statusLabel || hint) && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          {(status || statusLabel) && (
            <StatusBadge
              status={status}
              tone={statusTone}
              label={statusLabel}
            />
          )}
          {hint && (
            <span className="text-xs text-muted-foreground tabular-nums">
              {hint}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
