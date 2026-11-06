import { useEffect, useState } from 'react';

/**
 * ¿El elemento está dentro de la pantalla? Devuelve una referencia por callback (el elemento puede montarse después,
 * por ejemplo cuando termina de cargar la ficha), el elemento observado y si está a la vista. Sin
 * `IntersectionObserver` se asume que sí, para no mostrar elementos auxiliares que dependen de que salga de la vista.
 */
export const useIsInView = <T extends Element>() => {
  const [element, setElement] = useState<T | null>(null);
  const [isInView, setIsInView] = useState(true);

  useEffect(() => {
    if (!element || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(([entry]) => setIsInView(entry?.isIntersecting ?? true));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  return { ref: setElement, element, isInView };
};
