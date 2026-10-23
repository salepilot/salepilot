import { defineConfig } from 'vite';

// Eliminar msw del bundle de producción si VITE_API_MOCKING no es true
export default defineConfig(() => {
  const isMocking = process.env.VITE_API_MOCKING === 'true';

  return {
    plugins: [
      {
        name: 'remove-msw-in-prod',
        transform(code, id) {
          if (!isMocking && (id.includes('/mocks/') || id.includes('mockServiceWorker'))) {
            return { code: 'export default {};', map: null };
          }
          return null;
        },
      },
    ],
  };
});
