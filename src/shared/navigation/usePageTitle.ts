import { useEffect } from 'react';

/**
 * Título declarado por la pantalla activa (p. ej. con el nombre del pedido). El hook de foco y título del marco
 * (`useRouteFocusAndTitle`) lo respeta en lugar de pisarlo con el título base de la ruta: un solo lugar escribe
 * `document.title` (R10-LS-12).
 */
let declaredTitle: string | null = null;

export const getDeclaredPageTitle = (): string | null => declaredTitle;

/** La pantalla declara su título completo (ya con el nombre de la aplicación); `undefined` o vacío no declara nada. */
export const usePageTitle = (title?: string | null): void => {
  useEffect(() => {
    if (!title) return undefined;
    declaredTitle = title;
    document.title = title;
    return () => {
      if (declaredTitle === title) declaredTitle = null;
    };
  }, [title]);
};
