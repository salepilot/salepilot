import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => {
  const isMocking = process.env.VITE_API_MOCKING === 'true';

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'remove-msw-in-prod',
        transform(code, id) {
          if (!isMocking && (id.includes('/mocks/') || id.includes('mockServiceWorker'))) {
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
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
