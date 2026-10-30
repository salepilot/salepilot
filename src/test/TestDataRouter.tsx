import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

interface TestDataRouterProps {
  children: ReactNode;
  initialEntries?: string[];
}

/** Enrutador de datos para pruebas de pantallas que usan `useBlocker`, que no funciona con `MemoryRouter`. */
export const TestDataRouter = ({ children, initialEntries = ['/'] }: TestDataRouterProps) => (
  <RouterProvider router={createMemoryRouter([{ path: '*', element: children }], { initialEntries })} />
);
