import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'node:fs';
import { defineConfig } from 'vite';
import { visualizer } from 'rollup-plugin-visualizer';

export default defineConfig(({ mode }) => {
  const isMocking = process.env.VITE_API_MOCKING === 'true';

  return {
    plugins: [
      react(),
      tailwindcss(),
      visualizer({ open: false, filename: 'dist/stats.html' }),
      {
        name: 'remove-msw-in-prod',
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
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
