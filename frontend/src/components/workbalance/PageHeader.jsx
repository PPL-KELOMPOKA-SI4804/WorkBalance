import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

export function PageHeader({
  breadcrumbs,
  title,
  badge,
  description,
  actions,
  filters,
  tabs,
  headingAs = 'h1',
  className,
}) {
  const HeadingTag = headingAs === 'h2' ? 'h2' : 'h1';
  const breadcrumbItems = Array.isArray(breadcrumbs)
    ? breadcrumbs
    : typeof breadcrumbs === 'string' && breadcrumbs.trim() !== ''
      ? [{ label: breadcrumbs }]
      : [];

  return (
    <div data-slot="page-header" className={cn('flex flex-col gap-3', className)}>
      {breadcrumbItems.length > 0 && (
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1 text-xs leading-4 text-muted-foreground"
        >
          {breadcrumbItems.map((item, idx) => {
            const label = typeof item === 'string' ? item : item?.label;
            const to = typeof item === 'object' ? item?.to : undefined;
            const onClick = typeof item === 'object' ? item?.onClick : undefined;

            return (
              <span key={`${label || 'crumb'}-${idx}`} className="inline-flex items-center gap-1">
                {idx > 0 && (
                  <ChevronRight
                    className="size-3 shrink-0 text-[var(--ds-icon-subtlest)]"
                    aria-hidden="true"
                  />
                )}
                {to ? (
                  <Link
                    to={to}
                    className="transition-colors hover:text-[var(--ds-link)] hover:underline"
                  >
                    {label}
                  </Link>
                ) : onClick ? (
                  <button
                    type="button"
                    onClick={onClick}
                    className="transition-colors hover:text-[var(--ds-link)] hover:underline"
                  >
                    {label}
                  </button>
                ) : (
                  <span>{label}</span>
                )}
              </span>
            );
          })}
        </nav>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <HeadingTag className="font-heading text-[22px] leading-7 font-semibold tracking-[-0.02em] text-foreground sm:text-2xl">
              {title}
            </HeadingTag>
            {badge}
          </div>
          {description && (
            <p className="max-w-3xl text-sm leading-5 text-muted-foreground">
              {description}
            </p>
          )}
        </div>

        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </div>

      {filters && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {filters}
        </div>
      )}

      {tabs && <div className="pt-1">{tabs}</div>}
    </div>
  );
}
