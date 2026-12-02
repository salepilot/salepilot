// Escribe dist/_redirects para Netlify después de `vite build`.
// - /api/* se reenvía al API (Railway) como proxy: el navegador solo habla con su propio origen. Es lo que exige la CSP
//   (`connect-src 'self'`) y mantiene la cookie de sesión en el mismo sitio (sin SameSite=None).
// - Todo lo demás cae en index.html (SPA).
// Requiere API_ORIGIN (https://<servicio>.up.railway.app, sin ruta). Sin él el despliegue falla a propósito: un front sin API
// serviría una pantalla de error en lugar de avisar.
import { writeFileSync } from 'node:fs';

const raw = process.env.API_ORIGIN?.trim() ?? '';
let origin;
try {
  const url = new URL(raw);
  if (url.protocol !== 'https:' || url.pathname !== '/' || url.search !== '' || url.username !== '') throw new Error('forma');
  origin = url.origin;
} catch {
  console.error('API_ORIGIN debe ser el origen https del API, por ejemplo https://salepilot-api.up.railway.app (sin ruta).');
  process.exit(1);
}

const rules = [`/api/*  ${origin}/api/:splat  200`, '/*  /index.html  200', ''].join('\n');
writeFileSync(new URL('../dist/_redirects', import.meta.url), rules);
console.log(`dist/_redirects escrito: /api/* -> ${origin}`);
