import js from '@eslint/js';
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
);
