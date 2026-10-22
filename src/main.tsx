// Validate environment variables strictly at application boot
import '@/shared/config/env';

import { createRoot } from 'react-dom/client';
import App from './app/App';
import './index.css';

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(<App />);
}
