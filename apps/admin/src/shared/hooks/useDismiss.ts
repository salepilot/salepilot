import { useEffect, type RefObject } from 'react';

/** Cierra un menú desplegable con Escape o un clic/toque fuera de él. */
export const useDismiss = (containerRef: RefObject<HTMLElement | null>, open: boolean, onClose: () => void): void => {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (containerRef.current && event.target instanceof Node && !containerRef.current.contains(event.target)) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [containerRef, open, onClose]);
};
