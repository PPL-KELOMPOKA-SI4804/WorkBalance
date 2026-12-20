import { useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { useRouteIsActive } from '@/context/WorkspaceShellContext';
import { getNavTabGroupForLocation } from '@/lib/navigation';
import { PageHeader, WorkspaceNavTabs } from '@/components/workbalance';
import { WorkspaceFooter } from './WorkspaceFooter';

export function WorkspacePageContainer({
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
        <div className="wb-header-band w-full print:hidden">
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
        <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 py-5 sm:px-6 lg:px-8 print:max-w-none print:p-0">
          {children}
        </main>
        <WorkspaceFooter role={user?.role} />
      </div>
    </div>
  );
}
