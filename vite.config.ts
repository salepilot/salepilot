import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import { visualizer } from 'rollup-plugin-visualizer';
import { resolveApiMocking } from './src/shared/config/mocking';
import { buildSurfaceHosts, SURFACE_DOMAIN_DEFAULTS } from './src/shared/config/surface.defaults';
import { buildContentSecurityPolicy, renderHeadersFile } from './src/shared/config/securityHeaders';

/**
 * Paquetes que toda superficie necesita al arrancar: van juntos y en caché larga. Se comparan por nombre exacto; lo
 * demás lo reparte el empaquetador según quién lo importa, para que una ruta no arrastre las librerías de otra.
 */
const CORE_PACKAGES = new Set(['react', 'react-dom', 'scheduler', 'react-router', 'react-router-dom']);

/** Nombre del paquete de un módulo de `node_modules` (`nombre` o `@ambito/nombre`). */
const packageNameOf = (id: string): string | null => {
  const inside = id.replace(/\\/g, '/').split('/node_modules/').slice(1).pop();
  const [first, second] = inside?.split('/') ?? [];
  if (!first) return null;
  return first.startsWith('@') && second ? `${first}/${second}` : first;
};

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const isMocking = resolveApiMocking(env.VITE_API_MOCKING, mode);
  let outDir = path.resolve(__dirname, 'dist');

  return {
    plugins: [
      react(),
      tailwindcss(),
      // El informe de tamaños es opcional (`BUNDLE_STATS=true`) y queda fuera de `dist`: lo que está ahí se publica.
      ...(process.env.BUNDLE_STATS === 'true'
        ? [visualizer({ open: false, filename: 'bundle-stats/stats.html' })]
        : []),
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
          // La lista va en un <meta> (public/boot/theme-boot.js la lee): sin scripts en línea.
          const hosts = JSON.stringify([...panelHosts, ...marketingHosts]).replace(/"/g, '&quot;');
          return html.replace('__THEME_BOOT_HOSTS__', hosts);
        },
      },
      {
        // CSP sin scripts en línea (única fuente: src/shared/config/securityHeaders.ts). Va en el <meta> del HTML y, al
        // construir, se completa en `dist/_headers` con frame-ancestors y el resto de cabeceras (el <meta> no puede).
        name: 'content-security-policy',
        transformIndexHtml: {
          order: 'pre',
          handler: (html: string) =>
            html.replace('__CSP__', buildContentSecurityPolicy({ development: command === 'serve', meta: true, mocking: isMocking })),
        },
        closeBundle() {
          if (command === 'build') fs.writeFileSync(path.join(outDir, '_headers'), renderHeadersFile({ mocking: isMocking }));
        },
      },
      {
        name: 'remove-msw-in-prod',
        transform(code, id) {
          const isTest = process.env.NODE_ENV === 'test' || mode === 'test';
          if (!isMocking && !isTest && (id.includes('/mocks/') || id.includes('mockServiceWorker'))) {
            return { code: 'export default {};', map: null };
          }
          return null;
        },
        configResolved(config) {
          outDir = path.resolve(config.root, config.build.outDir);
        },
        closeBundle() {
          if (!isMocking) {
            const swPath = path.join(outDir, 'mockServiceWorker.js');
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
            const name = packageNameOf(id);
            return name !== null && CORE_PACKAGES.has(name) ? 'react-vendor' : undefined;
          },
        },
      },
      chunkSizeWarningLimit: 600,
      reportCompressedSize: true,
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      // Solo nombres conocidos (además de localhost e IP, que Vite siempre admite): así una página ajena no puede leer el
      // servidor de desarrollo cambiando su DNS. Un entorno en la nube añade el suyo con `DEV_ALLOWED_HOSTS` (separados por coma).
      allowedHosts: ['.localhost', ...(process.env.DEV_ALLOWED_HOSTS?.split(',').filter(Boolean) ?? [])],
      // Datos reales en desarrollo: define VITE_DEV_PROXY_TARGET (staging, nunca producción). Con
      // VITE_API_MOCKING=false todo pasa al backend; con true, solo lo que MSW no maneja (modo híbrido).
      // `/downloads` (CSV firmados) y `/media` (archivos locales) cuelgan de la raíz del API, no de `/api`: sin ellos
      // las descargas darían 404 en desarrollo. `VITE_DEV_PROXY_KEEP_HOST=true` conserva el host del navegador
      // (`<slug>.localhost`): el API resuelve la tienda por el host y, hacia un API local, no debe reescribirse.
      ...(env.VITE_DEV_PROXY_TARGET
        ? {
            proxy: Object.fromEntries(
              ['/api', '/downloads', '/media'].map((prefix) => [
                prefix,
                { target: env.VITE_DEV_PROXY_TARGET, changeOrigin: env.VITE_DEV_PROXY_KEEP_HOST !== 'true', cookieDomainRewrite: '' },
              ])
            ),
          }
        : {}),
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
