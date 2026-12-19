import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { matchPath, Navigate, useLocation } from 'react-router-dom';
import { WorkspacePageSkeleton } from '@/components/workbalance/WorkspacePageSkeleton';
import { getDefaultRouteForRole, useAuth } from '@/context/AuthContext';
import {
  KeepAliveRouteProvider,
  resetWorkspaceMutationState,
} from '@/context/WorkspaceShellContext';

function matchRoute(routes, pathname) {
  for (const route of routes) {
    const patterns = Array.isArray(route.paths)
      ? route.paths
      : route.path
        ? [route.path]
        : [];

    for (const pattern of patterns) {
      if (matchPath({ path: pattern, end: true }, pathname)) {
        return route;
      }
    }
  }
  return null;
}

/**
 * Keeps visited authenticated routes mounted inside the current user session
 * so switching back restores state and scroll position instantaneously (0ms).
 * Automatically resets the cache on logout or role/user switch (NFR-01).
 */
export function KeepAliveRoutes({ routes = [], fallback = null }) {
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();

  const sessionKey = user ? `${user.id}:${user.role}` : 'anonymous';
  const matchedRoute = useMemo(
    () => matchRoute(routes, location.pathname),
    [routes, location.pathname]
  );

  const isRoleAllowed = Boolean(
    matchedRoute &&
      user &&
      (!matchedRoute.allowedRoles?.length ||
        matchedRoute.allowedRoles.includes(user.role))
  );

  const activeKey = !authLoading && isRoleAllowed ? matchedRoute.key : null;

  const [mountedEntries, setMountedEntries] = useState([]);
  const scrollPositionsRef = useRef(new Map());
  const activeKeyRef = useRef(activeKey);
  const prevSessionKeyRef = useRef(sessionKey);
  const prevActiveKeyRef = useRef(null);
  const isRestoringScrollRef = useRef(false);

  activeKeyRef.current = activeKey;

  // Reset all cached route instances and scroll history whenever the user session changes.
  useEffect(() => {
    if (prevSessionKeyRef.current === sessionKey) {
      return;
    }
    prevSessionKeyRef.current = sessionKey;
    prevActiveKeyRef.current = null;
    scrollPositionsRef.current.clear();
    resetWorkspaceMutationState();
    setMountedEntries([]);
  }, [sessionKey]);

  // Continuously track window scroll position for whichever kept-alive route is active.
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleScroll = () => {
      if (isRestoringScrollRef.current) return;
      const currentKey = activeKeyRef.current;
      if (currentKey) {
        scrollPositionsRef.current.set(currentKey, window.scrollY);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Register newly visited routes and bump activation counters when returning to cached ones.
  useEffect(() => {
    if (authLoading || !user || !matchedRoute || !isRoleAllowed) {
      return;
    }

    const now = Date.now();
    const switchedFromAnother =
      prevActiveKeyRef.current !== null &&
      prevActiveKeyRef.current !== matchedRoute.key;

    setMountedEntries((prev) => {
      const existingIdx = prev.findIndex((entry) => entry.key === matchedRoute.key);
      if (existingIdx === -1) {
        return [
          ...prev,
          {
            key: matchedRoute.key,
            element: matchedRoute.element,
            activationCount: 1,
            activatedAt: now,
          },
        ];
      }

      if (!switchedFromAnother) {
        return prev;
      }

      return prev.map((entry, idx) =>
        idx === existingIdx
          ? {
              ...entry,
              activationCount: entry.activationCount + 1,
              activatedAt: now,
            }
          : entry
      );
    });

    if (prevActiveKeyRef.current !== matchedRoute.key) {
      const hasSavedScroll = scrollPositionsRef.current.has(matchedRoute.key);
      const targetY = hasSavedScroll
        ? scrollPositionsRef.current.get(matchedRoute.key) || 0
        : 0;

      prevActiveKeyRef.current = matchedRoute.key;

      if (typeof window !== 'undefined') {
        isRestoringScrollRef.current = true;
        window.requestAnimationFrame(() => {
          window.scrollTo({ top: targetY, behavior: 'instant' });
          window.requestAnimationFrame(() => {
            isRestoringScrollRef.current = false;
          });
        });
      }
    }
  }, [authLoading, user, matchedRoute, isRoleAllowed]);

  if (!authLoading && !user) {
    return <Navigate to="/login" replace />;
  }

  if (!authLoading && matchedRoute && !isRoleAllowed && user) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
  }

  if (!authLoading && !matchedRoute) {
    return fallback;
  }

  return (
    <>
      {mountedEntries.map((entry) => {
        const isActive = entry.key === activeKey;
        return (
          <KeepAliveRouteProvider
            key={`${sessionKey}:${entry.key}`}
            isActive={isActive}
            routeKey={entry.key}
            activationCount={entry.activationCount}
            activatedAt={entry.activatedAt}
          >
            <div
              data-keep-alive-key={entry.key}
              hidden={!isActive}
              className={isActive ? 'contents' : 'hidden'}
            >
              <Suspense fallback={<WorkspacePageSkeleton />}>
                {entry.element}
              </Suspense>
            </div>
          </KeepAliveRouteProvider>
        );
      })}
    </>
  );
}
