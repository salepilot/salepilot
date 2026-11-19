import js from '@eslint/js';
import typescriptEslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import i18next from 'eslint-plugin-i18next';

/**
 * packages/ui: componentes presentacionales compartidos. No dependen de la app: sin `@/`, sin `src/**` del panel,
 * sin apps/admin, sin i18n ni red (los textos llegan por props). `lucide-react` solo se importa aquí.
 */
export default typescriptEslint.config(
  { ignores: ['node_modules'], linterOptions: { reportUnusedDisableDirectives: 'off' } },
  js.configs.recommended,
  ...typescriptEslint.configs.recommended,
  {
    plugins: { 'react-hooks': reactHooks, 'jsx-a11y': jsxA11y, i18next },
    languageOptions: { parserOptions: { project: ['./tsconfig.json'], tsconfigRootDir: import.meta.dirname } },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': ['error', { 'ts-expect-error': 'allow-with-description', 'ts-ignore': true, 'ts-nocheck': true }],
      'no-console': 'error',
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@/*', '@/**'], message: 'packages/ui no depende de la app: los textos y el estado llegan por props.' },
            { group: ['@salepilot/admin', '@salepilot/admin/*', '@salepilot/api', '@salepilot/api/*', '@salepilot/auth-rbac'], message: 'packages/ui no importa de apps ni de auth-rbac.' },
            { group: ['../../../src/**', '../../../../src/**', '../../../apps/**', '../../../../apps/**'], message: 'packages/ui no importa de src/** ni de apps/**.' },
          ],
        },
      ],
    },
  },
);
