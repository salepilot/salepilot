import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Product } from './types';

/** Contexto de producto que la ficha comparte con el asesor; nunca viaja al servidor hasta que la persona escribe. */
export interface AssistantProductContext {
  product: Product | null;
}

export interface AssistantUiContextValue {
  isOpen: boolean;
  context: AssistantProductContext;
  open: () => void;
  close: () => void;
  toggle: () => void;
  setContext: (context: AssistantProductContext | null) => void;
}

const EMPTY_CONTEXT: AssistantProductContext = { product: null };

const noop = (): void => {
  // Sin proveedor (pruebas aisladas de la tienda) el asesor simplemente no se abre.
};

const AssistantUiContext = createContext<AssistantUiContextValue>({
  isOpen: false,
  context: EMPTY_CONTEXT,
  open: noop,
  close: noop,
  toggle: noop,
  setContext: noop,
});

/**
 * Estado de interfaz del asesor de compras. Vive en `shared/commerce` para que la tienda pueda
 * abrirlo desde la ficha sin importar la feature del asistente (fronteras app → features → shared).
 */
export const AssistantUiProvider = ({ children }: { children: ReactNode }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [context, setContextState] = useState<AssistantProductContext>(EMPTY_CONTEXT);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((current) => !current), []);
  const setContext = useCallback((next: AssistantProductContext | null) => {
    setContextState(next ?? EMPTY_CONTEXT);
  }, []);

  const value = useMemo(
    () => ({ isOpen, context, open, close, toggle, setContext }),
    [isOpen, context, open, close, toggle, setContext],
  );

  return <AssistantUiContext.Provider value={value}>{children}</AssistantUiContext.Provider>;
};

/** Sin proveedor devuelve un estado neutro: abrir el asesor no rompe una pantalla aislada. */
export const useAssistantUi = (): AssistantUiContextValue => useContext(AssistantUiContext);
