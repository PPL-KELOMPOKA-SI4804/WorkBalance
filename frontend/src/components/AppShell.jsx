import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { useWorkspaceShell } from '@/context/WorkspaceShellContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  getDashboardItemForRole,
  getInitials,
  getNavGroupsForRole,
  ROLE_LABELS,
  ROLE_TONES,
} from '@/lib/navigation';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { BrandLogo, CommandMenu } from '@/components/workbalance';
import {
  QUICK_CREATE_BY_ROLE,
  readInitialCollapsed,
  writeCollapsedPreference,
} from './shell/shellConfig';
import { SidebarNav } from './shell/SidebarNav';
import { WorkspaceContextHeader } from './shell/WorkspaceContextHeader';
import { RegulatoryFooter } from './shell/WorkspaceFooter';
import { WorkspacePageContainer } from './shell/WorkspacePageContainer';
import { WorkspaceTopBar } from './shell/WorkspaceTopBar';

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

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      writeCollapsedPreference(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const handleSidebarShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key === '[') {
        event.preventDefault();
        toggleCollapsed();
      }
    };
    window.addEventListener('keydown', handleSidebarShortcut);
    return () => window.removeEventListener('keydown', handleSidebarShortcut);
  }, [toggleCollapsed]);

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
      <WorkspaceTopBar
        user={user}
        roleLabel={roleLabel}
        roleTone={roleTone}
        fullName={fullName}
        initials={initials}
        employeeCode={employeeCode}
        departmentName={departmentName}
        quickCreateItems={quickCreateItems}
        currentPathname={location.pathname}
        collapsed={collapsed}
        loggingOut={loggingOut}
        onToggleCollapsed={toggleCollapsed}
        onOpenMobile={() => setMobileOpen(true)}
        onOpenCommand={() => setCommandOpen(true)}
        onNavigate={navigate}
        onLogout={handleLogout}
      />

      {/* Workspace Body: Fixed Left Sidebar + Scrollable Canvas */}
      <div className="flex min-h-[calc(100vh-3.5rem)] flex-1">
        {/* Desktop Collapsible Left Sidebar (240px / 56px below 56px top bar) */}
        <aside
          className={cn(
            'fixed top-14 bottom-0 left-0 z-30 hidden flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-200 ease-out lg:flex print:hidden',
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
            'flex min-w-0 flex-1 flex-col transition-[padding-left] duration-200 ease-out print:pl-0',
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
