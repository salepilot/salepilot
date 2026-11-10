import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import { visualizer } from 'rollup-plugin-visualizer';
import { buildSurfaceHosts, SURFACE_DOMAIN_DEFAULTS } from './src/shared/config/surface.defaults';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const isMocking = env.VITE_API_MOCKING
    ? env.VITE_API_MOCKING === 'true'
    : mode !== 'production';

  return {
    plugins: [
      react(),
      tailwindcss(),
      visualizer({ open: false, filename: 'dist/stats.html' }),
      {
        // Hosts del panel y de marketing para el script de arranque del tema (index.html): solo ahí aplica el tema
        // guardado antes del primer pintado; la tienda es siempre clara. Mismos valores por defecto que `env.ts`.
        name: 'theme-boot-hosts',
        transformIndexHtml(html: string) {
          const { panelHosts, marketingHosts } = buildSurfaceHosts(
            env.VITE_PUBLIC_DOMAIN || SURFACE_DOMAIN_DEFAULTS.publicDomain,
            env.VITE_PANEL_SUBDOMAIN || SURFACE_DOMAIN_DEFAULTS.panelSubdomain,
            env.VITE_LOCAL_DOMAIN || SURFACE_DOMAIN_DEFAULTS.localDomain
          );
          return html.replace('__THEME_BOOT_HOSTS__', JSON.stringify([...panelHosts, ...marketingHosts]));
        },
      },
      {
        name: 'remove-msw-in-prod',
        transformIndexHtml(html: string) {
          if (!isMocking || mode === 'production') {
            return html;
          }

          // Solo desarrollo con mocks: las fotos del catálogo de ejemplo salen de Pexels. La CSP de producción no cambia.
          return html.replace(
            /(<meta http-equiv="Content-Security-Policy" content=")([^"]*)(" \/>)/,
            (_match, prefix: string, policy: string, suffix: string) =>
              `${prefix}worker-src 'self' blob:; ${policy.replace(/img-src ([^;]*)/, 'img-src $1 https://images.pexels.com')}${suffix}`
          );
        },
        transform(code, id) {
          const isTest = process.env.NODE_ENV === 'test' || mode === 'test';
          if (!isMocking && !isTest && (id.includes('/mocks/') || id.includes('mockServiceWorker'))) {
            return { code: 'export default {};', map: null };
          }
          return null;
        },
        closeBundle() {
          if (!isMocking) {
            const swPath = path.resolve(__dirname, 'dist/mockServiceWorker.js');
            if (fs.existsSync(swPath)) {
              fs.unlinkSync(swPath);
            }
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      target: 'es2022',
      sourcemap: false,
      minify: 'esbuild',
      cssMinify: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('react') || id.includes('react-dom') || id.includes('react-router-dom')) {
                return 'react-vendor';
              }
              if (id.includes('lucide-react')) {
                return 'icons';
              }
              if (id.includes('motion')) {
                return 'animation';
              }
              if (id.includes('@tanstack/react-query')) {
                return 'query';
              }
              if (id.includes('recharts')) {
                return 'charts';
              }
              if (id.includes('i18next') || id.includes('react-i18next')) {
                return 'i18n';
              }
              if (id.includes('date-fns')) {
                return 'utils';
              }
              if (id.includes('papaparse')) {
                return 'csv';
              }
              if (id.includes('zod')) {
                return 'validation';
              }
              return 'vendor';
            }
          },
        },
      },
      chunkSizeWarningLimit: 600,
      reportCompressedSize: true,
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true,
      // Datos reales en desarrollo: define VITE_DEV_PROXY_TARGET (staging, nunca producción). Con
      // VITE_API_MOCKING=false todo pasa al backend; con true, solo lo que MSW no maneja (modo híbrido).
      ...(env.VITE_DEV_PROXY_TARGET
        ? { proxy: { '/api': { target: env.VITE_DEV_PROXY_TARGET, changeOrigin: true, cookieDomainRewrite: '' } } }
        : {}),
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
