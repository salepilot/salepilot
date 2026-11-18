import { panelPath } from '@/shared/navigation';

/** Origen ficticio para validar que la ruta de retorno es interna. */
const ORIGIN_BASE = 'https://salepilot.local';

type ReturnLocation = {
  pathname: string;
  search?: string;
  hash?: string;
};

const isReturnLocation = (value: unknown): value is ReturnLocation => {
  if (typeof value !== 'object' || value === null || !('pathname' in value)) {
    return false;
  }

  const { pathname } = value;
  const search = 'search' in value ? value.search : undefined;
  const hash = 'hash' in value ? value.hash : undefined;
  return (
    typeof pathname === 'string' &&
    (search === undefined || typeof search === 'string') &&
    (hash === undefined || typeof hash === 'string')
  );
};

/**
 * Devuelve una ruta interna segura para volver tras iniciar sesión; si no hay, el inicio del panel.
 * No es «/»: esa ruta solo redirige y dejaba un salto en blanco entre el acceso y el panel.
 */
export const getInternalReturnPath = (state: unknown, currentPath: string): string => {
  const fallback = panelPath.dashboard();
  if (typeof state !== 'object' || state === null || !('from' in state)) {
    return fallback;
  }

  const from = state.from;
  if (
    !isReturnLocation(from) ||
    !from.pathname.startsWith('/') ||
    from.pathname.startsWith('//') ||
    from.pathname.includes('\\')
  ) {
    return fallback;
  }

  const destination = new URL(
    `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`,
    ORIGIN_BASE
  );
  const path = `${destination.pathname}${destination.search}${destination.hash}`;
  return destination.origin === ORIGIN_BASE && path !== currentPath
    ? path
    : fallback;
};
