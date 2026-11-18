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
);
