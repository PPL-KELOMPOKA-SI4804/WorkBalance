import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';

/**
 * Module-level mutation bus so write operations on one kept-alive page
 * trigger silent background refreshes when related pages become active again.
 */
const mutationTimestamps = new Map();

export function markWorkspaceMutated(scope = 'all') {
  const now = Date.now();
  mutationTimestamps.set('all', now);
  if (scope && scope !== 'all') {
    mutationTimestamps.set(scope, now);
  }
}

export function getLastWorkspaceMutationAt(scope = 'all') {
  const globalTs = mutationTimestamps.get('all') || 0;
  if (!scope || scope === 'all') {
    return globalTs;
  }
  const scopedTs = mutationTimestamps.get(scope) || 0;
  return Math.max(globalTs, scopedTs);
}

export function resetWorkspaceMutationState() {
  mutationTimestamps.clear();
}

const DEFAULT_SHELL_CONTEXT = {
  isInsidePersistentShell: false,
  headerConfig: null,
  setHeaderConfig: () => {},
  clearHeaderConfig: () => {},
};

const WorkspaceShellContext = createContext(DEFAULT_SHELL_CONTEXT);

export function WorkspaceShellProvider({ children }) {
  const [headerConfig, setHeaderConfigState] = useState(null);

  const setHeaderConfig = useCallback((routeKey, config) => {
    setHeaderConfigState({
      routeKey: routeKey || '__default__',
      ...(config || {}),
    });
  }, []);

  const clearHeaderConfig = useCallback((routeKey) => {
    setHeaderConfigState((prev) => {
      if (!prev) return prev;
      if (routeKey && prev.routeKey !== routeKey) {
        return prev;
      }
      return null;
    });
  }, []);

  const value = useMemo(
    () => ({
      isInsidePersistentShell: true,
      headerConfig,
      setHeaderConfig,
      clearHeaderConfig,
    }),
    [headerConfig, setHeaderConfig, clearHeaderConfig]
  );

  return (
    <WorkspaceShellContext.Provider value={value}>
      {children}
    </WorkspaceShellContext.Provider>
  );
}

export function useWorkspaceShell() {
  return useContext(WorkspaceShellContext);
}

const DEFAULT_KEEP_ALIVE_ROUTE = {
  isActive: true,
  routeKey: null,
  activationCount: 1,
  activatedAt: 0,
};

const KeepAliveRouteContext = createContext(DEFAULT_KEEP_ALIVE_ROUTE);

export function KeepAliveRouteProvider({
  isActive = true,
  routeKey = null,
  activationCount = 1,
  activatedAt = 0,
  children,
}) {
  const value = useMemo(
    () => ({
      isActive: Boolean(isActive),
      routeKey,
      activationCount,
      activatedAt,
    }),
    [isActive, routeKey, activationCount, activatedAt]
  );

  return (
    <KeepAliveRouteContext.Provider value={value}>
      {children}
    </KeepAliveRouteContext.Provider>
  );
}

export function useKeepAliveRoute() {
  return useContext(KeepAliveRouteContext);
}

export function useRouteIsActive() {
  return useKeepAliveRoute().isActive;
}
