import '@salepilot/ui/icons/panel';
import { createRoot } from 'react-dom/client';
import { isDevelopmentMode } from '@/shared/config/env';
import { CatalogApp } from './CatalogApp';
import '../index.css';

/** Solo desarrollo: la entrada no forma parte del build (Vite solo empaqueta `index.html`) y además se niega fuera de `npm run dev`. */
const rootElement = document.getElementById('root');
if (rootElement && isDevelopmentMode) {
  createRoot(rootElement).render(<CatalogApp />);
}
