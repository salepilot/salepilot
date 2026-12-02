import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { cpSync } from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { securityHeaders } from './security/headers.ts';

/** En producción no hay carpeta public (nada de mocks), pero el logo de marca que usa el Laboratorio UI sí se publica: se copia solo `assets/brand`. */
const brandAssetsPlugin = (): Plugin => ({
  name: 'admin-brand-assets',
  apply: 'build',
  closeBundle() {
    cpSync(path.resolve(import.meta.dirname, 'public/assets/brand'), path.resolve(import.meta.dirname, 'dist/assets/brand'), { recursive: true });
  },
});

/** Calcula el hash de cada script en línea del HTML y escribe la CSP en el `<meta>`: producción sin `unsafe-inline`. */
const cspPlugin = (production: boolean): Plugin => ({
  name: 'admin-csp',
  transformIndexHtml(html) {
    const hashes = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g)).map(
      (match) => `sha256-${createHash('sha256').update(match[1] ?? '').digest('base64')}`,
    );
    // `frame-ancestors` solo vale como cabecera HTTP (en un <meta> se ignora y el navegador avisa): aquí se omite.
    const policy = (securityHeaders(production, hashes)['Content-Security-Policy'] ?? '').replace(/;\s*frame-ancestors[^;]*/, '');
    return html.replace('__CSP__', policy);
  },
});

/** Superficie Control Plane: app Vite propia (puerto 3001, host admin.localhost). Su bundle no incluye código del panel ni de la tienda. */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const production = mode !== 'development';
  return {
    plugins: [react(), tailwindcss(), cspPlugin(production), ...(production ? [brandAssetsPlugin()] : [])],
    resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
    // El Service Worker de MSW solo existe en desarrollo: fuera de él no hay carpeta public (nada de mocks en producción).
    publicDir: mode === 'development' ? 'public' : false,
    build: {
      target: 'es2022',
      sourcemap: false,
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) return 'react-vendor';
            if (id.includes('lucide-react')) return 'icons';
            if (id.includes('zod') || id.includes('react-hook-form') || id.includes('@hookform')) return 'forms';
            return 'vendor';
          },
        },
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3001,
      strictPort: true,
      allowedHosts: true,
      headers: securityHeaders(production),
      ...(env.VITE_DEV_PROXY_TARGET
        ? { proxy: { '/api': { target: env.VITE_DEV_PROXY_TARGET, changeOrigin: true, cookieDomainRewrite: '' } } }
        : {}),
    },
    preview: { port: 3001, strictPort: true, allowedHosts: true, headers: securityHeaders(true) },
  };
});
