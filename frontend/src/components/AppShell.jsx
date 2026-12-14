import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Briefcase,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Clock,
  HeartHandshake,
  Layers,
  ListChecks,
  LogOut,
  Menu,
  MessageSquareWarning,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { useRouteIsActive, useWorkspaceShell } from '@/context/WorkspaceShellContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  getDashboardItemForRole,
  getInitials,
  getNavGroupsForRole,
  getNavTabGroupForLocation,
  ROLE_LABELS,
  ROLE_TONES,
} from '@/lib/navigation';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Spinner } from '@/components/ui/spinner';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  BrandLogo,
  CommandMenu,
  PageHeader,
  StatusBadge,
  ThemeSwitch,
  WorkspaceNavTabs,
} from '@/components/workbalance';

const SIDEBAR_STORAGE_KEY = 'wb_sidebar_collapsed';

const WORKSPACE_META_BY_ROLE = {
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

const QUICK_CREATE_BY_ROLE = {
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

function readInitialCollapsed() {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function WorkspaceContextHeader({ role, departmentName, collapsed }) {
  const meta = WORKSPACE_META_BY_ROLE[role] || {
    title: 'Ruang Kerja WorkBalance',
    icon: Layers,
  };
  const ContextIcon = meta.icon;
  const subtitle = departmentName || 'WorkBalance DSS';

  if (collapsed) {
    return (
      <div className="flex justify-center border-b border-sidebar-border py-2.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="flex size-8 items-center justify-center rounded-[6px] bg-[var(--ds-background-selected)] text-[var(--ds-text-selected)]">
              <ContextIcon className="size-4" aria-hidden="true" />
            </div>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={8}>
            <div className="flex flex-col">
              <span className="font-semibold">{meta.title}</span>
              <span className="text-xs opacity-85">{subtitle}</span>
            </div>
          </TooltipContent>
        </Tooltip>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 border-b border-sidebar-border px-3 py-2.5">
      <div className="flex size-7 shrink-0 items-center justify-center rounded-[6px] bg-[var(--ds-background-selected)] text-[var(--ds-text-selected)]">
        <ContextIcon className="size-4" aria-hidden="true" />
      </div>
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-[13px] leading-4 font-semibold text-foreground">
          {meta.title}
        </span>
        <span className="truncate text-[11px] leading-4 text-[var(--ds-text-subtlest)]">
          {subtitle}
        </span>
      </div>
    </div>
  );
}

function SidebarNav({
  dashboardItem,
  groups,
  pathname,
  collapsed,
  onNavigate,
  layoutScope = 'desktop',
}) {
  const prefersReducedMotion = useReducedMotion();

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

  const toggleGroup = (id) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isDashboardActive = dashboardItem && pathname === dashboardItem.to;
  const DashboardIcon = dashboardItem?.icon;

  return (
    <div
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
              <div key={group.id} className="flex flex-col items-center gap-0.5 border-t border-border pt-1.5">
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

function RegulatoryFooter({ collapsed }) {
  if (collapsed) {
    return (
      <div className="flex justify-center border-t border-sidebar-border py-2.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="flex size-8 items-center justify-center rounded-[6px] text-muted-foreground">
              <Scale className="size-4" aria-hidden="true" />
            </div>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={8}>
            PP No. 35/2021 · 40j normal, maks 18j lembur/minggu
          </TooltipContent>
        </Tooltip>
      </div>
    );
  }

  return (
    <div className="border-t border-sidebar-border px-3 py-2.5">
      <div
        className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground tabular-nums"
        title="PP No. 35/2021 · 40j normal, maks 18j lembur/minggu"
      >
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <Scale aria-hidden="true" className="size-3.5 shrink-0 text-[var(--ds-icon-brand)]" />
          <span className="truncate">PP 35/2021 · Maks 18j/mg</span>
        </span>
        <kbd className="hidden shrink-0 rounded-[4px] border border-border bg-secondary px-1 py-0.5 font-mono text-[10px] leading-none text-muted-foreground lg:inline">
          Ctrl [
        </kbd>
      </div>
    </div>
  );
}

function WorkspaceFooter({ role }) {
  const roleTitle = WORKSPACE_META_BY_ROLE[role]?.title || 'Ruang Kerja';

  return (
    <footer className="mt-auto border-t border-border/70 bg-[color-mix(in_srgb,var(--ds-surface)_72%,transparent)]">
      <div className="mx-auto flex w-full max-w-[1480px] flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-2.5 text-[11.5px] text-muted-foreground sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="font-semibold text-foreground">WorkBalance</span>
          <span aria-hidden="true" className="text-[var(--ds-icon-subtlest)]">
            ·
          </span>
          <span>Decent Work, Better Life</span>
          <span aria-hidden="true" className="text-[var(--ds-icon-subtlest)]">
            ·
          </span>
          <span>{roleTitle}</span>
          <span aria-hidden="true" className="hidden text-[var(--ds-icon-subtlest)] sm:inline">
            ·
          </span>
          <span className="hidden tabular-nums sm:inline">PP No. 35/2021 · NFR-02</span>
        </div>

        <div className="hidden items-center gap-3 sm:inline-flex">
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded-[4px] border border-border bg-secondary px-1 py-0.5 font-mono text-[10px] leading-none text-foreground">
              Ctrl K
            </kbd>
            <span>Cari</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded-[4px] border border-border bg-secondary px-1 py-0.5 font-mono text-[10px] leading-none text-foreground">
              Ctrl [
            </kbd>
            <span>Sidebar</span>
          </span>
        </div>
      </div>
    </footer>
  );
}

function WorkspacePageContainer({
  title,
  pageTitle,
  breadcrumb,
  description,
  actions,
  headerExtra,
  navTabs,
  hidePageHeader = false,
  children,
}) {
  const { user } = useAuth();
  const location = useLocation();
  const isRouteActive = useRouteIsActive();
  const cachedLocationRef = useRef({
    pathname: location.pathname,
    search: location.search,
    tabGroup: getNavTabGroupForLocation(
      user?.role,
      location.pathname,
      location.search
    ),
  });

  if (isRouteActive) {
    cachedLocationRef.current = {
      pathname: location.pathname,
      search: location.search,
      tabGroup: getNavTabGroupForLocation(
        user?.role,
        location.pathname,
        location.search
      ),
    };
  }

  const activeLocation = cachedLocationRef.current;
  const resolvedHeading = pageTitle || title;

  const normalizedParent = breadcrumb
    ? String(breadcrumb).split('/')[0].trim()
    : '';
  const showBreadcrumb =
    Boolean(normalizedParent) &&
    normalizedParent.toLowerCase() !== String(title || '').trim().toLowerCase() &&
    normalizedParent.toLowerCase() !== String(resolvedHeading || '').trim().toLowerCase();

  const breadcrumbItems = showBreadcrumb
    ? ['WorkBalance', normalizedParent]
    : ['WorkBalance'];

  const resolvedNavTabs =
    navTabs === false
      ? null
      : navTabs ||
        (activeLocation.tabGroup?.tabs?.length ? (
          <WorkspaceNavTabs
            tabs={activeLocation.tabGroup.tabs}
            ariaLabel={activeLocation.tabGroup.label}
            pathname={activeLocation.pathname}
            search={activeLocation.search}
          />
        ) : null);

  const showHeaderBand = !hidePageHeader && Boolean(resolvedHeading);

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] flex-1 flex-col">
      {showHeaderBand && (
        <div className="wb-header-band w-full">
          <div
            className={cn(
              'mx-auto w-full max-w-[1480px] px-4 pt-4 sm:px-6 lg:px-8',
              resolvedNavTabs ? 'pb-0' : 'pb-4'
            )}
          >
            <PageHeader
              breadcrumbs={breadcrumbItems}
              title={resolvedHeading}
              badge={headerExtra}
              description={description}
              actions={actions}
              tabs={resolvedNavTabs}
            />
          </div>
        </div>
      )}

      <div className="wb-workspace-canvas flex flex-1 flex-col">
        <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 py-5 sm:px-6 lg:px-8">
          {children}
        </main>
        <WorkspaceFooter role={user?.role} />
      </div>
    </div>
  );
}

export function PersistentAppShell({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readInitialCollapsed);
  const [loggingOut, setLoggingOut] = useState(false);

  const dashboardItem = getDashboardItemForRole(user?.role);
  const navGroups = getNavGroupsForRole(user?.role);
  const quickCreateItems = QUICK_CREATE_BY_ROLE[user?.role] || [];
  const fullName = user?.employee?.full_name || user?.email || 'Pengguna';
  const roleLabel = ROLE_LABELS[user?.role] || user?.role || 'Pengguna';
  const roleTone = ROLE_TONES[user?.role] || 'neutral';
  const initials = getInitials(user?.employee?.full_name, user?.email);
  const employeeCode = user?.employee?.employee_code;
  const departmentName = user?.employee?.department?.name;

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors in restricted contexts
      }
      return next;
    });
  };

  useEffect(() => {
    const handleSidebarShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key === '[') {
        event.preventDefault();
        toggleCollapsed();
      }
    };
    window.addEventListener('keydown', handleSidebarShortcut);
    return () => window.removeEventListener('keydown', handleSidebarShortcut);
  }, []);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Jira Cloud Global Sticky Top Bar (56px / h-14) */}
      <header className="sticky top-0 z-40 flex h-14 w-full items-center justify-between gap-3 border-b border-border bg-[var(--ds-surface)] px-3 sm:px-4">
        {/* Left Zone: Mobile Trigger + Desktop Collapse Toggle + Brand */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Buka navigasi"
          >
            <Menu className="size-4" />
          </Button>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={toggleCollapsed}
                aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
                className="hidden text-muted-foreground hover:text-foreground lg:inline-flex"
              >
                {collapsed ? (
                  <PanelLeftOpen className="size-4" />
                ) : (
                  <PanelLeftClose className="size-4" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6}>
              <span className="inline-flex items-center gap-2">
                <span>{collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}</span>
                <kbd className="rounded-[3px] border border-border bg-secondary px-1 py-0.5 font-mono text-[10px] leading-none text-foreground">
                  Ctrl [
                </kbd>
              </span>
            </TooltipContent>
          </Tooltip>

          <Link
            to="/"
            className="flex min-w-0 items-center rounded-[6px] px-1.5 py-1 transition-colors hover:bg-hover-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-border-focused)]"
            aria-label="Beranda WorkBalance"
          >
            <BrandLogo variant="compact" className="hidden min-[400px]:inline-flex" />
            <BrandLogo variant="mark" className="min-[400px]:hidden" />
          </Link>
        </div>

        {/* Center Zone: Wide Jira Command Search + Primary + Buat */}
        <div className="flex min-w-0 flex-1 items-center justify-center gap-2 max-w-[680px]">
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label="Cari modul, halaman, atau tindakan"
            className="hidden h-8 flex-1 max-w-[480px] items-center justify-between gap-2 rounded-[6px] border border-[var(--ds-border-input-search)] bg-[var(--ds-background-input)] px-2.5 text-sm text-muted-foreground transition-colors hover:border-hover-border hover:bg-[var(--ds-background-input-hovered)] hover:text-foreground focus-visible:border-[var(--ds-border-focused)] focus-visible:ring-2 focus-visible:ring-[var(--ds-border-focused)]/30 focus-visible:outline-none md:flex"
          >
            <span className="inline-flex min-w-0 items-center gap-2 truncate">
              <Search
                aria-hidden="true"
                className="size-3.5 shrink-0 text-[var(--ds-icon-subtlest)]"
              />
              <span className="truncate text-[13px]">
                Cari modul, halaman, atau tindakan...
              </span>
            </span>
            <kbd className="shrink-0 rounded-[4px] border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px] leading-none font-normal text-foreground">
              Ctrl K
            </kbd>
          </button>

          {quickCreateItems.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" className="h-8 gap-1.5 px-3 font-semibold">
                  <Plus className="size-4" />
                  <span>Buat</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center" className="w-64">
                <DropdownMenuLabel className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ds-text-subtlest)]">
                  Tindakan Cepat ({roleLabel})
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  {quickCreateItems.map((item) => {
                    const ItemIcon = item.icon;
                    return (
                      <DropdownMenuItem
                        key={item.to}
                        onSelect={() => {
                          if (location.pathname !== item.to) {
                            navigate(item.to);
                          }
                        }}
                        className="items-start gap-2.5 py-2"
                      >
                        <ItemIcon className="mt-0.5 size-4 shrink-0 text-[var(--ds-icon-brand)]" />
                        <div className="flex min-w-0 flex-col">
                          <span className="text-[13px] font-medium text-foreground">
                            {item.label}
                          </span>
                          <span className="line-clamp-1 text-[11px] text-muted-foreground">
                            {item.description}
                          </span>
                        </div>
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* Right Zone: Mobile Search + Compliance Badge + ThemeSwitch + User Profile */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setCommandOpen(true)}
            aria-label="Cari modul"
            className="text-muted-foreground hover:text-foreground md:hidden"
          >
            <Search className="size-4" />
          </Button>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Info Kepatuhan PP No. 35/2021"
                className="hidden text-muted-foreground hover:text-foreground sm:inline-flex"
              >
                <Scale className="size-4 text-[var(--ds-icon-brand)]" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6}>
              PP No. 35/2021: 40j normal/minggu, maks 4j lembur/hari & 18j/minggu
            </TooltipContent>
          </Tooltip>

          <ThemeSwitch />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={`Menu akun ${fullName}`}
                className="flex items-center gap-2 rounded-[6px] px-1.5 py-1 text-left transition-colors hover:bg-hover-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-border-focused)]"
              >
                <Avatar className="size-8 border border-border">
                  <AvatarFallback className="bg-[var(--ds-background-selected)] text-xs font-semibold text-[var(--ds-text-selected)]">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className="hidden max-w-[136px] flex-col md:flex">
                  <span className="truncate text-xs leading-tight font-semibold text-foreground">
                    {fullName}
                  </span>
                  <span className="truncate text-[11px] leading-tight text-muted-foreground">
                    {roleLabel}
                  </span>
                </div>
                <ChevronDown className="hidden size-3.5 text-muted-foreground md:block" />
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="flex flex-col gap-1.5 font-normal">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-foreground">
                    {fullName}
                  </span>
                  <StatusBadge tone={roleTone} label={roleLabel} />
                </div>
                <span className="truncate text-xs text-muted-foreground">
                  {user?.email}
                </span>
                {(employeeCode || departmentName) && (
                  <span className="truncate text-xs text-muted-foreground">
                    {employeeCode && <span className="font-mono">{employeeCode}</span>}
                    {employeeCode && departmentName ? ' · ' : ''}
                    {departmentName}
                  </span>
                )}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem
                  variant="destructive"
                  disabled={loggingOut}
                  onSelect={(event) => {
                    event.preventDefault();
                    handleLogout();
                  }}
                >
                  {loggingOut ? (
                    <Spinner className="size-4" />
                  ) : (
                    <LogOut className="size-4" />
                  )}
                  <span>{loggingOut ? 'Keluar...' : 'Keluar'}</span>
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Workspace Body: Fixed Left Sidebar + Scrollable Canvas */}
      <div className="flex min-h-[calc(100vh-3.5rem)] flex-1">
        {/* Desktop Collapsible Left Sidebar (240px / 56px below 56px top bar) */}
        <aside
          className={cn(
            'fixed top-14 bottom-0 left-0 z-30 hidden flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-200 ease-out lg:flex',
            collapsed ? 'w-14' : 'w-60'
          )}
        >
          <WorkspaceContextHeader
            role={user?.role}
            departmentName={departmentName}
            collapsed={collapsed}
          />

          <SidebarNav
            dashboardItem={dashboardItem}
            groups={navGroups}
            pathname={location.pathname}
            collapsed={collapsed}
            layoutScope="desktop"
          />

          <RegulatoryFooter collapsed={collapsed} />
        </aside>

        {/* Mobile / Tablet Accessible Sheet Navigation */}
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent
            side="left"
            className="flex w-72 flex-col gap-0 bg-sidebar p-0"
          >
            <SheetHeader className="flex h-14 flex-row items-center border-b border-sidebar-border px-4 py-0">
              <BrandLogo variant="compact" />
              <SheetTitle className="sr-only">Navigasi WorkBalance</SheetTitle>
              <SheetDescription className="sr-only">
                Menu navigasi utama berdasarkan peran pengguna.
              </SheetDescription>
            </SheetHeader>

            <WorkspaceContextHeader
              role={user?.role}
              departmentName={departmentName}
              collapsed={false}
            />

            <SidebarNav
              dashboardItem={dashboardItem}
              groups={navGroups}
              pathname={location.pathname}
              collapsed={false}
              layoutScope="mobile"
              onNavigate={() => setMobileOpen(false)}
            />

            <RegulatoryFooter collapsed={false} />
          </SheetContent>
        </Sheet>

        {/* Main Workspace Canvas */}
        <div
          className={cn(
            'flex min-w-0 flex-1 flex-col transition-[padding-left] duration-200 ease-out',
            collapsed ? 'lg:pl-14' : 'lg:pl-60'
          )}
        >
          {children}
        </div>
      </div>

      {/* Global Ctrl+K Command Palette */}
      <CommandMenu
        open={commandOpen}
        onOpenChange={setCommandOpen}
        role={user?.role}
      />
    </div>
  );
}

export default function AppShell({
  title,
  pageTitle,
  breadcrumb,
  description,
  actions,
  headerExtra,
  navTabs,
  hidePageHeader = false,
  children,
}) {
  useDocumentTitle(title);
  const { isInsidePersistentShell } = useWorkspaceShell();

  const content = (
    <WorkspacePageContainer
      title={title}
      pageTitle={pageTitle}
      breadcrumb={breadcrumb}
      description={description}
      actions={actions}
      headerExtra={headerExtra}
      navTabs={navTabs}
      hidePageHeader={hidePageHeader}
    >
      {children}
    </WorkspacePageContainer>
  );

  if (isInsidePersistentShell) {
    return content;
  }

  return <PersistentAppShell>{content}</PersistentAppShell>;
}
