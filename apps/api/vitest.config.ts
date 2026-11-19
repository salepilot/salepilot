import { defineConfig } from 'vitest/config';

/**
 * Cada archivo de pruebas de la API arranca su propio MongoDB en memoria. Con muchos archivos en paralelo el arranque
 * pasa de los 10 s por defecto de los ganchos, así que se amplían (la prueba en sí sigue acotada).
 */
export default defineConfig({
  test: {
    hookTimeout: 120_000,
    testTimeout: 60_000,
  },
});
