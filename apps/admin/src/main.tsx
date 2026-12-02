import '@salepilot/ui/icons/admin';
import '@salepilot/ui/icons/ui';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { isMockingEnabled } from '@/shared/config';
import { App } from './app/App';
import './index.css';

const render = (): void => {
  const rootElement = document.getElementById('root');
  if (rootElement) {
    createRoot(rootElement).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  }
};

// Los mocks de `/cp/*` existen solo con `npm run dev:admin`. `import.meta.env.DEV` hace que la compilación
// elimine esta rama y su `import()` completos: ningún mock llega a staging ni a producción.
if (import.meta.env.DEV && isMockingEnabled) {
  void import('./mocks/browser').then(({ startMockWorker }) => startMockWorker()).then(render, render);
} else {
  render();
}
