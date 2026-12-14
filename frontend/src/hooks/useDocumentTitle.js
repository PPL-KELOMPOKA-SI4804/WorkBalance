import { useEffect } from 'react';
import { useRouteIsActive } from '@/context/WorkspaceShellContext';

const APP_TITLE = 'WorkBalance';

export function useDocumentTitle(pageTitle) {
  const isRouteActive = useRouteIsActive();

  useEffect(() => {
    if (!isRouteActive || pageTitle === null || pageTitle === undefined) {
      return undefined;
    }
    const cleaned = typeof pageTitle === 'string' ? pageTitle.trim() : '';
    const nextTitle = cleaned ? `${cleaned} | ${APP_TITLE}` : APP_TITLE;
    document.title = nextTitle;

    return undefined;
  }, [pageTitle, isRouteActive]);

  useEffect(() => {
    return () => {
      document.title = APP_TITLE;
    };
  }, []);
}
