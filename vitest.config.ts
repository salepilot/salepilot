import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

export default defineConfig((env) =>
  mergeConfig(
    typeof viteConfig === 'function' ? viteConfig(env) : viteConfig,
    defineConfig({
      test: {
        globals: true,
        environment: 'jsdom',
        setupFiles: ['./src/test/setup.ts'],
        include: ['src/test/**/*.test.{ts,tsx}', 'src/**/*.test.{ts,tsx}'],
        isolate: true,
        testTimeout: 15000,
        coverage: {
          provider: 'v8',
          reporter: ['text', 'json-summary', 'html'],
          include: ['src/features/**', 'src/shared/lib/**'],
          exclude: [
            'src/**/*.test.{ts,tsx}',
            'src/**/*.d.ts',
            'src/test/**',
            'src/mocks/**',
            'src/**/index.ts',
            'src/**/types.ts',
          ],
          thresholds: {
            'src/features/**': {
              statements: 70,
              branches: 70,
              functions: 70,
              lines: 70,
            },
            'src/shared/lib/**': {
              statements: 70,
              branches: 70,
              functions: 70,
              lines: 70,
            },
          },
        },
      },
    })
  )
);
