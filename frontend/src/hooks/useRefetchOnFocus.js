import { useEffect, useRef } from 'react';
import {
  getLastWorkspaceMutationAt,
  useKeepAliveRoute,
} from '@/context/WorkspaceShellContext';

/**
 * Silently triggers a refetch callback when the browser tab regains focus
 * or when a kept-alive route becomes active again after becoming stale or
 * after another page mutates shared workspace data.
 */
export function useRefetchOnFocus(
  callback,
  {
    minIntervalMs = 60000,
    staleOnReactivateMs = 30000,
    enabled = true,
    refetchOnReactivate = true,
    scope = 'all',
  } = {}
) {
  const { isActive, activationCount } = useKeepAliveRoute();
  const callbackRef = useRef(callback);
  const lastRunRef = useRef(Date.now());
  const prevActivationCountRef = useRef(activationCount);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled || !isActive || typeof window === 'undefined') {
      return undefined;
    }

    const triggerIfStale = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') {
        return;
      }
      const now = Date.now();
      if (now - lastRunRef.current < minIntervalMs) {
        return;
      }
      lastRunRef.current = now;
      callbackRef.current?.();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerIfStale();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', triggerIfStale);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', triggerIfStale);
    };
  }, [enabled, isActive, minIntervalMs]);

  useEffect(() => {
    if (!isActive || activationCount <= 1) {
      prevActivationCountRef.current = activationCount;
      return;
    }

    if (prevActivationCountRef.current === activationCount) {
      return;
    }
    prevActivationCountRef.current = activationCount;

    if (!enabled || !refetchOnReactivate) {
      return;
    }

    const now = Date.now();
    const isTimeStale = now - lastRunRef.current >= staleOnReactivateMs;
    const hasRecentMutation = getLastWorkspaceMutationAt(scope) > lastRunRef.current;

    if (isTimeStale || hasRecentMutation) {
      lastRunRef.current = now;
      callbackRef.current?.();
    }
  }, [
    isActive,
    activationCount,
    enabled,
    refetchOnReactivate,
    staleOnReactivateMs,
    scope,
  ]);
}
