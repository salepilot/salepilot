import { useEffect, useRef, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

/**
 * Monta una muestra dentro de su propio router de datos en memoria. Algunos componentes (`UnsavedChangesGuard` usa
 * `useBlocker`) exigen un router de datos y el Control Plane usa `BrowserRouter`; React Router no admite anidar uno en
 * otro, así que la muestra vive en una raíz de React aparte (sin contexto heredado) y nunca toca la dirección real.
 */
export const IsolatedRouter = ({ Content, initialPath }: { Content: ComponentType; initialPath: string }) => {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    // Un contenedor nuevo por efecto: StrictMode monta dos veces y una raíz no puede crearse sobre el mismo nodo.
    const container = document.createElement('div');
    host.appendChild(container);
    const root = createRoot(container);
    const router = createMemoryRouter([{ path: '*', element: <Content /> }], { initialEntries: [initialPath] });
    root.render(<RouterProvider router={router} />);
    return () => {
      router.dispose();
      // Se desmonta fuera del ciclo de renderizado actual: React no admite desmontar otra raíz durante un efecto.
      queueMicrotask(() => {
        root.unmount();
        container.remove();
      });
    };
  }, [Content, initialPath]);

  return <div ref={hostRef} />;
};
