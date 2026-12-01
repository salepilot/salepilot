import '@salepilot/ui/icons/panel';
// Validate environment variables strictly at application boot
import { env, isMockingEnabled } from '@/shared/config/env';
import { initCaptcha } from '@/shared/captcha';

import { createRoot } from 'react-dom/client';
import App from './app/App';
import './index.css';

initCaptcha(env.VITE_TURNSTILE_SITE_KEY, isMockingEnabled);

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(<App />);
}
