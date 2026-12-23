import { Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AnimatedNumber } from './AnimatedNumber';
import { StatusBadge } from './StatusBadge';

const CELL_BORDER_CLASSES = [
  'sm:border-r sm:border-b border-border',
  'sm:border-b border-border',
  'sm:border-r border-border',
  '',
];

export function HeroBentoCard({
  metrics = [],
  chartTitle,
  chartSubtitle,
  chartLegend,
  chartActions,
  children,
  className,
}) {
  const safeMetrics = metrics.slice(0, 4);

  return (
    <section
      data-slot="hero-bento-card"
      className={cn(
        'grid grid-cols-1 overflow-hidden rounded-[8px] border border-border bg-[var(--ds-surface-raised)] shadow-[var(--ds-shadow-raised)] xl:grid-cols-12',
        className
      )}
    >
      {/* Left 5 cols: 2x2 Divided KPI Grid */}
      <div className="grid grid-cols-1 divide-y divide-border border-b border-border sm:grid-cols-2 sm:divide-y-0 xl:col-span-5 xl:border-r xl:border-b-0">
        {safeMetrics.map((item, index) => {
          const Icon = item.icon;
          const isInteractive = typeof item.onClick === 'function';
          const CellTag = isInteractive ? 'button' : 'div';
          const cellProps = isInteractive
            ? {
                type: 'button',
                onClick: item.onClick,
                'aria-label': item.ariaLabel || `Lihat asal metrik ${item.label}`,
              }
            : {};

          return (
            <CellTag
              key={item.key || item.label || index}
              {...cellProps}
              className={cn(
                'group flex flex-col justify-between gap-3.5 p-4 transition-colors duration-150 hover:bg-[var(--ds-surface-raised-hovered)] sm:p-5',
                isInteractive &&
                  'w-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                CELL_BORDER_CLASSES[index] || ''
              )}
            >
              <div className="flex items-center justify-between gap-2">
                {Icon && (
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-[6px] bg-secondary text-[var(--ds-icon-subtle)] transition-colors duration-150 group-hover:bg-[var(--ds-background-selected)] group-hover:text-[var(--ds-icon-selected)]">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                )}
                {item.topRight ??
                  (isInteractive ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ds-text-subtlest)] transition-colors group-hover:text-[var(--ds-link)]">
                      <Info aria-hidden="true" className="size-3.5" />
                      <span>Asal skor</span>
                    </span>
                  ) : null)}
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-baseline gap-1">
                    <AnimatedNumber
                      value={item.value}
                      className="text-[26px] leading-none font-bold tracking-[-0.025em] text-foreground tabular-nums"
                    />
                    {item.unit && (
                      <span className="text-xs font-medium text-muted-foreground tabular-nums">
                        {item.unit}
                      </span>
                    )}
                  </div>
                  {(item.status || item.statusLabel) && (
                    <StatusBadge
                      status={item.status}
                      tone={item.statusTone}
                      label={item.statusLabel}
                      showDot={item.showDot ?? false}
                    />
                  )}
                </div>

                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                  <span className="text-xs font-medium text-muted-foreground text-balance">
                    {item.label}
                  </span>
                  {item.hint && (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {item.hint}
                    </span>
                  )}
                </div>
              </div>
            </CellTag>
          );
        })}
      </div>

      {/* Right 7 cols: Integrated Chart Panel */}
      <div className="flex flex-col justify-between gap-4 p-4 sm:p-5 xl:col-span-7">
        {(chartTitle || chartSubtitle || chartLegend || chartActions) && (
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              {chartTitle && (
                <h2 className="font-heading text-[15px] font-semibold tracking-[-0.015em] text-foreground">
                  {chartTitle}
                </h2>
              )}
              {chartSubtitle && (
                <p className="text-xs text-muted-foreground tabular-nums">
                  {chartSubtitle}
                </p>
              )}
              {chartLegend && (
                <div className="flex flex-wrap items-center gap-4 pt-0.5 text-xs text-muted-foreground">
                  {chartLegend}
                </div>
              )}
            </div>
            {chartActions && (
              <div className="flex flex-wrap items-center gap-2">
                {chartActions}
              </div>
            )}
          </div>
        )}

        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </section>
  );
}
