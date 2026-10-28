import { createRoot } from 'react-dom/client';
import { DevPanel } from './DevPanel';

const CONTAINER_ID = 'mock-dev-panel';

/** Monta el panel en su propia raíz, fuera de `#root`: no altera el layout, el foco ni las auditorías de la app. */
export const mountDevPanel = (): void => {
  if (document.getElementById(CONTAINER_ID)) return;
  const container = document.createElement('div');
  container.id = CONTAINER_ID;
  document.body.appendChild(container);
  createRoot(container).render(<DevPanel />);
};
