import { cn } from '@/lib/utils';

const TONE_CLASSES = {
  neutral: 'border-border bg-secondary text-muted-foreground',
  info: 'border-info-border bg-info-subtle text-info',
  success: 'border-success-border bg-success-subtle text-success',
  warning: 'border-warning-border bg-warning-subtle text-warning',
  danger: 'border-danger-border bg-danger-subtle text-danger',
  discovery: 'border-discovery-border bg-discovery-subtle text-discovery',
};

const ICON_TONE_CLASSES = {
  neutral: 'text-[var(--ds-icon-subtle)]',
  info: 'text-[var(--ds-icon-information)]',
  success: 'text-[var(--ds-icon-success)]',
  warning: 'text-[var(--ds-icon-warning)]',
  danger: 'text-[var(--ds-icon-danger)]',
  discovery: 'text-[var(--ds-icon-discovery)]',
};

const SIZE_CLASSES = {
  sm: 'h-[18px] gap-1 px-1 text-[10.5px] leading-none',
  default: 'h-5 gap-1 px-1.5 text-[11px] leading-none',
};

export function IssueKeyChip({
  code,
  prefix,
  id,
  padLength = 3,
  icon: Icon,
  tone = 'neutral',
  size = 'default',
  interactive = false,
  className,
  ...props
}) {
  const resolvedTone = TONE_CLASSES[tone] ? tone : 'neutral';
  const resolvedSize = SIZE_CLASSES[size] || SIZE_CLASSES.default;

  let displayKey = '-';
  if (code !== undefined && code !== null && String(code).trim() !== '') {
    displayKey = String(code).trim();
  } else if (prefix && id !== undefined && id !== null && String(id).trim() !== '') {
    const rawId = String(id).trim();
    const formattedId = /^\d+$/.test(rawId) ? rawId.padStart(padLength, '0') : rawId;
    displayKey = `${String(prefix).toUpperCase()}-${formattedId}`;
  }

  return (
    <span
      data-slot="issue-key-chip"
      data-tone={resolvedTone}
      className={cn(
        'inline-flex shrink-0 items-center rounded-[4px] border font-mono font-medium uppercase tracking-[0.02em] whitespace-nowrap tabular-nums select-none transition-colors',
        resolvedSize,
        TONE_CLASSES[resolvedTone],
        interactive &&
          'cursor-pointer hover:border-hover-border hover:text-[var(--ds-link)] hover:underline',
        className
      )}
      {...props}
    >
      {Icon && (
        <Icon
          className={cn('size-3 shrink-0', ICON_TONE_CLASSES[resolvedTone])}
          aria-hidden="true"
        />
      )}
      <span>{displayKey}</span>
    </span>
  );
}
