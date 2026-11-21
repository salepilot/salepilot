import js from '@eslint/js';
import { fileURLToPath } from 'node:url';
import boundaries from 'eslint-plugin-boundaries';
import typescriptEslint from 'typescript-eslint';

export default typescriptEslint.config(
  js.configs.recommended,
  ...typescriptEslint.configs.recommended,
  {
    files: ['src/**/*.ts', 'scripts/**/*.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-assertions': [
        'error',
        { assertionStyle: 'as', objectLiteralTypeAssertions: 'never' },
      ],
      '@typescript-eslint/ban-ts-comment': [
        'error',
        { 'ts-expect-error': 'allow-with-description', 'ts-ignore': true, 'ts-nocheck': true },
      ],
      'no-console': 'error',
      // Frontera del monorepo: el API solo comparte código con packages/*, nunca con el front.
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/*', '../../../src/**', '../../../../src/**', '../../../../../src/**', '../../../../../../src/**'],
              message: 'apps/api no importa del front (src/). Lo compartido vive en packages/*.',
            },
          ],
        },
      ],
    },
  },
  {
    // Aislamiento por tenant estructural (R1): el acceso a una colección pasa por `tenantCollection` (negocio) o por
    // `globalCollection` (lista cerrada de colecciones globales). `db.collection(...)` directo queda prohibido.
    files: ['src/**/*.ts'],
    ignores: ['src/infrastructure/mongo/tenantCollection.ts', 'src/**/*.test.ts', 'src/testing/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.property.name='collection']",
          message:
            'Use tenantCollection(db, nombre) para datos de negocio o globalCollection(db, nombre) para las colecciones globales declaradas (infrastructure/mongo/tenantCollection.ts).',
        },
      ],
    },
  },
  {
    // Fronteras de la arquitectura modular (R3): domain → application → infrastructure → http, y un módulo no importa
    // los internos de otro. Se comunican por puertos (application/ports) y por el contrato; `compose.ts` los cablea.
    files: ['src/**/*.ts'],
    ignores: ['src/**/*.test.ts'],
    plugins: { boundaries },
    settings: {
      // Los imports del API llevan extensión .js (ESM): el resolver propio (JavaScript puro) los lleva a su .ts.
      'import/resolver': { [fileURLToPath(new URL('./eslint-resolver.cjs', import.meta.url))]: {} },
      'boundaries/include': ['src/**/*.ts'],
      'boundaries/elements': [
        { type: 'domain', pattern: 'src/modules/*/domain/**', mode: 'full', capture: ['module'] },
        { type: 'application', pattern: 'src/modules/*/application/**', mode: 'full', capture: ['module'] },
        { type: 'infrastructure', pattern: 'src/modules/*/infrastructure/**', mode: 'full', capture: ['module'] },
        { type: 'http', pattern: 'src/modules/*/http/**', mode: 'full', capture: ['module'] },
        { type: 'compose', pattern: ['src/compose.ts', 'src/index.ts'], mode: 'full' },
        { type: 'http-core', pattern: 'src/http/**', mode: 'full' },
        { type: 'infra-core', pattern: 'src/infrastructure/**', mode: 'full' },
        { type: 'shared', pattern: ['src/shared/**', 'src/config/**'], mode: 'full' },
        { type: 'testing', pattern: 'src/testing/**', mode: 'full' },
      ],
    },
    rules: {
      'boundaries/element-types': [
        'error',
        {
          default: 'disallow',
          rules: [
            { from: 'domain', allow: [['domain', { module: '${from.module}' }], 'shared'] },
            {
              from: 'application',
              allow: [['domain', { module: '${from.module}' }], ['application', { module: '${from.module}' }], 'shared'],
            },
            {
              from: 'infrastructure',
              allow: [
                ['domain', { module: '${from.module}' }],
                ['application', { module: '${from.module}' }],
                ['infrastructure', { module: '${from.module}' }],
                'infra-core',
                'shared',
              ],
            },
            {
              from: 'http',
              allow: [
                ['domain', { module: '${from.module}' }],
                ['application', { module: '${from.module}' }],
                ['http', { module: '${from.module}' }],
                'http-core',
                'shared',
              ],
            },
            // El núcleo HTTP autentica con el módulo de acceso (`auth`): su puerto y su dominio son el núcleo de identidad.
            { from: 'http-core', allow: ['http-core', 'infra-core', 'shared', ['application', { module: 'auth' }], ['domain', { module: 'auth' }]] },
            { from: 'infra-core', allow: ['infra-core', 'shared'] },
            { from: 'shared', allow: ['shared'] },
            { from: 'compose', allow: ['domain', 'application', 'infrastructure', 'http', 'http-core', 'infra-core', 'shared', 'compose'] },
            { from: 'testing', allow: ['domain', 'application', 'infrastructure', 'http', 'http-core', 'infra-core', 'shared', 'compose', 'testing'] },
          ],
        },
      ],
    },
  },
  {
    // Un `application` no importa Fastify: el middleware vive en `http`.
    files: ['src/modules/*/application/**/*.ts'],
    ignores: ['src/**/*.test.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ group: ['fastify', 'fastify/*', '@fastify/*'], message: 'application no importa Fastify: el middleware vive en http.' }] }],
    },
  },
);
