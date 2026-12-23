import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

let savedDesktopSidebarScrollTop = 0;

export function SidebarNav({
  dashboardItem,
  groups,
  pathname,
  collapsed,
  onNavigate,
  layoutScope = 'desktop',
}) {
  const prefersReducedMotion = useReducedMotion();
  const navScrollRef = useRef(null);

  const [openGroups, setOpenGroups] = useState(() => {
    const initial = {};
    for (const g of groups) {
      initial[g.id] = true;
    }
    return initial;
  });

  useEffect(() => {
    setOpenGroups((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const g of groups) {
        if (!(g.id in next)) {
          next[g.id] = true;
          changed = true;
        }
        if (g.items.some((item) => item.to === pathname) && !next[g.id]) {
          next[g.id] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [groups, pathname]);

  useLayoutEffect(() => {
    if (layoutScope !== 'desktop' || !navScrollRef.current) {
      return;
    }
    if (savedDesktopSidebarScrollTop > 0) {
      navScrollRef.current.scrollTop = savedDesktopSidebarScrollTop;
    }
  }, [layoutScope, pathname, collapsed]);

  const handleNavScroll = (event) => {
    if (layoutScope === 'desktop') {
      savedDesktopSidebarScrollTop = event.currentTarget.scrollTop;
    }
  };

  const toggleGroup = (id) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isDashboardActive = dashboardItem && pathname === dashboardItem.to;
  const DashboardIcon = dashboardItem?.icon;

  return (
    <div
      ref={navScrollRef}
      onScroll={handleNavScroll}
      data-slot="sidebar-nav-scroll"
      className={cn(
        'flex flex-1 flex-col overflow-x-hidden overflow-y-auto',
        collapsed
          ? 'no-scrollbar items-center gap-1.5 px-1.5 py-2'
          : 'gap-3 px-2.5 py-3'
      )}
    >
      {/* Top Workspace Overview Link */}
      {dashboardItem && (
        <div className={cn(collapsed ? 'flex w-full justify-center' : 'w-full')}>
          {collapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  to={dashboardItem.to}
                  onClick={onNavigate}
                  aria-current={isDashboardActive ? 'page' : undefined}
                  aria-label={dashboardItem.label}
                  className={cn(
                    'relative flex size-8 items-center justify-center rounded-[6px] transition-colors duration-150',
                    isDashboardActive
                      ? 'bg-[var(--ds-background-selected)] text-[var(--ds-text-selected)]'
                      : 'text-sidebar-foreground hover:bg-hover-surface hover:text-foreground'
                  )}
                >
                  {isDashboardActive && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r-[2px] bg-[var(--ds-border-selected)]"
                    />
                  )}
                  {DashboardIcon && (
                    <DashboardIcon
                      aria-hidden="true"
                      className={cn(
                        'size-4',
                        isDashboardActive ? 'text-[var(--ds-icon-selected)]' : ''
                      )}
                    />
                  )}
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right" sideOffset={8}>
                {dashboardItem.commandLabel || dashboardItem.label}
              </TooltipContent>
            </Tooltip>
          ) : (
            <Link
              to={dashboardItem.to}
              onClick={onNavigate}
              aria-current={isDashboardActive ? 'page' : undefined}
              className={cn(
                'relative flex h-8 w-full items-center gap-2.5 rounded-[6px] px-2.5 text-[13.5px] transition-colors duration-150',
                isDashboardActive
                  ? 'bg-[var(--ds-background-selected)] font-medium text-[var(--ds-text-selected)]'
                  : 'text-sidebar-foreground hover:bg-hover-surface hover:text-foreground'
              )}
            >
              {isDashboardActive && (
                <motion.span
                  layoutId={
                    prefersReducedMotion
                      ? undefined
                      : `wb-nav-indicator-${layoutScope}`
                  }
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  aria-hidden="true"
                  className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r-[2px] bg-[var(--ds-border-selected)]"
                />
              )}
              {DashboardIcon && (
                <DashboardIcon
                  aria-hidden="true"
                  className={cn(
                    'size-4 shrink-0',
                    isDashboardActive
                      ? 'text-[var(--ds-icon-selected)]'
                      : 'text-muted-foreground'
                  )}
                />
              )}
              <span className="truncate leading-5">{dashboardItem.label}</span>
            </Link>
          )}
        </div>
      )}

      {/* Jira Collapsible Navigation Sections */}
      <div className={cn('flex flex-col', collapsed ? 'w-full gap-1.5' : 'gap-2')}>
        {groups.map((group) => {
          const isOpen = Boolean(openGroups[group.id]);

          if (collapsed) {
            return (
              <div
                key={group.id}
                className="flex flex-col items-center gap-0.5 border-t border-border pt-1.5"
              >
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.to;
                  return (
                    <Tooltip key={item.to}>
                      <TooltipTrigger asChild>
                        <Link
                          to={item.to}
                          onClick={onNavigate}
                          aria-current={isActive ? 'page' : undefined}
                          aria-label={item.label}
                          className={cn(
                            'relative flex size-8 items-center justify-center rounded-[6px] transition-colors duration-150',
                            isActive
                              ? 'bg-[var(--ds-background-selected)] text-[var(--ds-text-selected)]'
                              : 'text-sidebar-foreground hover:bg-hover-surface hover:text-foreground'
                          )}
                        >
                          {isActive && (
                            <span
                              aria-hidden="true"
                              className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r-[2px] bg-[var(--ds-border-selected)]"
                            />
                          )}
                          <Icon
                            aria-hidden="true"
                            className={cn(
                              'size-4',
                              isActive ? 'text-[var(--ds-icon-selected)]' : ''
                            )}
                          />
                        </Link>
                      </TooltipTrigger>
                      <TooltipContent side="right" sideOffset={8}>
                        {item.label}
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            );
          }

          return (
            <div key={group.id} className="flex flex-col gap-0.5">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                aria-expanded={isOpen}
                className="group flex h-7 w-full items-center justify-between gap-2 rounded-[6px] px-2 text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)] transition-colors hover:bg-hover-surface hover:text-foreground"
              >
                <span className="truncate">{group.label}</span>
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    'size-3.5 shrink-0 text-[var(--ds-text-subtlest)] transition-transform duration-150 group-hover:text-foreground',
                    !isOpen && '-rotate-90'
                  )}
                />
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.nav
                    aria-label={group.label}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="flex flex-col gap-0.5 pt-0.5">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = pathname === item.to;
                        return (
                          <Link
                            key={item.to}
                            to={item.to}
                            onClick={onNavigate}
                            aria-current={isActive ? 'page' : undefined}
                            className={cn(
                              'relative flex h-8 items-center gap-2.5 rounded-[6px] px-2.5 text-[13.5px] transition-colors duration-150',
                              isActive
                                ? 'bg-[var(--ds-background-selected)] font-medium text-[var(--ds-text-selected)]'
                                : 'text-sidebar-foreground hover:bg-hover-surface hover:text-foreground'
                            )}
                          >
                            {isActive && (
                              <motion.span
                                layoutId={
                                  prefersReducedMotion
                                    ? undefined
                                    : `wb-nav-indicator-${layoutScope}`
                                }
                                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                                aria-hidden="true"
                                className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r-[2px] bg-[var(--ds-border-selected)]"
                              />
                            )}
                            <Icon
                              aria-hidden="true"
                              className={cn(
                                'size-4 shrink-0',
                                isActive
                                  ? 'text-[var(--ds-icon-selected)]'
                                  : 'text-muted-foreground'
                              )}
                            />
                            <span className="truncate leading-5">{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </motion.nav>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}
