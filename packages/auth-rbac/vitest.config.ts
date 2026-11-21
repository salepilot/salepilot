import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: ['src/**'],
      exclude: ['src/**/*.test.ts', 'src/**/*.d.ts'],
      // PROPUESTA (ajustable): umbral inicial = valor medido el 2026-11-21 (docs/backend/decisiones.md, R2).
      thresholds: { statements: 94, branches: 95, functions: 83, lines: 97 },
    },
  },
});
