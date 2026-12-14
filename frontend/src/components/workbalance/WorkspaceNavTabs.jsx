import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { isNavTabActive } from '@/lib/navigation';

/**
 * Jira-style horizontal navigation tabs seated flush along the bottom edge
 * of the full-bleed header band and synchronized directly with URL routing.
 */
export function WorkspaceNavTabs({
  tabs = [],
  ariaLabel = 'Navigasi modul',
  pathname = '',
  search = '',
  className,
}) {
  if (!Array.isArray(tabs) || tabs.length === 0) {
    return null;
  }

  return (
    <nav
      aria-label={ariaLabel}
      data-slot="workspace-nav-tabs"
      className={cn(
        'no-scrollbar -mb-px flex items-center gap-1 overflow-x-auto',
        className
      )}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = isNavTabActive(tab, pathname, search);

        return (
          <Link
            key={tab.id || tab.to}
            to={tab.to}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-t-[4px] px-2.5 text-[13px] whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-border-focused)]',
              active
                ? 'font-semibold text-[var(--ds-text-selected)]'
                : 'font-medium text-muted-foreground hover:bg-hover-surface/70 hover:text-foreground'
            )}
          >
            {Icon && (
              <Icon
                aria-hidden="true"
                className={cn(
                  'size-3.5 shrink-0',
                  active
                    ? 'text-[var(--ds-icon-selected)]'
                    : 'text-[var(--ds-icon-subtlest)]'
                )}
              />
            )}
            <span>{tab.label}</span>
            {active && (
              <span
                aria-hidden="true"
                className="absolute right-0 bottom-0 left-0 h-[2px] rounded-t-[2px] bg-[var(--ds-border-selected)]"
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
