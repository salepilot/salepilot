import { defineConfig } from 'vitest/config';

/**
 * Cada archivo de pruebas de la API arranca su propio MongoDB en memoria. Con muchos archivos en paralelo el arranque
 * pasa de los 10 s por defecto de los ganchos, así que se amplían (la prueba en sí sigue acotada).
 */
export default defineConfig({
  test: {
    hookTimeout: 120_000,
    testTimeout: 60_000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: ['src/**'],
      exclude: ['src/**/*.test.ts', 'src/**/*.d.ts', 'src/testing/**'],
      // PROPUESTA (ajustable): el umbral se fija con el primer valor medido en CI (docs/backend/decisiones.md, R2);
      // no se pudo medir en el equipo de la refactorización (mongod no arranca). Hasta entonces, sin mínimo.
      thresholds: { statements: 0, branches: 0, functions: 0, lines: 0 },
    },
  },
});
