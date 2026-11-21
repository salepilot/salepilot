import { createRequire } from 'node:module';
import path from 'node:path';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

// Servidor de las pruebas: TEST_MONGODB_URI, o MONGODB_URI del `.env` de la raíz; sin ninguna, Mongo en memoria.
const env = loadEnv('test', path.resolve(import.meta.dirname, '../..'), '');
const testMongoUri = process.env['TEST_MONGODB_URI'] || env['TEST_MONGODB_URI'] || env['MONGODB_URI'] || '';

/**
 * Cada archivo de pruebas de la API arranca su propio MongoDB en memoria. Con muchos archivos en paralelo el arranque
 * pasa de los 10 s por defecto de los ganchos, así que se amplían (la prueba en sí sigue acotada).
 */
// Si el binario nativo de argon2 no carga en este equipo, las pruebas usan un sustituto de node:crypto (testing/argon2Fallback.ts).
const nativeArgon2Loads = (): boolean => {
  try {
    createRequire(import.meta.url)('@node-rs/argon2');
    return true;
  } catch {
    return false;
  }
};

export default defineConfig({
  resolve: {
    alias: nativeArgon2Loads() ? {} : { '@node-rs/argon2': path.resolve(import.meta.dirname, 'src/testing/argon2Fallback.ts') },
  },
  test: {
    env: { TEST_MONGODB_URI: testMongoUri },
    // Un servidor compartido (Atlas M0: 100 bases y 500 colecciones) no admite tantos bancos de pruebas a la vez.
    ...(testMongoUri ? { maxWorkers: 3 } : {}),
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
