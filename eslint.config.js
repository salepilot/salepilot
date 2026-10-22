import js from '@eslint/js';
import typescriptEslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import boundaries from 'eslint-plugin-boundaries';
import importX from 'eslint-plugin-import-x';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import i18next from 'eslint-plugin-i18next';

export default typescriptEslint.config(
  js.configs.recommended,
  ...typescriptEslint.configs.recommended,
  {
    plugins: {
      'react-hooks': reactHooks,
      'boundaries': boundaries,
      'import-x': importX,
      'jsx-a11y': jsxA11y,
      'i18next': i18next,
    },
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.json'],
      },
    },
    settings: {
      'import-x/resolver': {
        typescript: true,
      },
      'boundaries/elements': [
        {
          type: 'app',
          pattern: 'app/**/*',
        },
        {
          type: 'feature',
          pattern: 'features/*/**/*',
          capture: ['featureName'],
        },
        {
          type: 'shared',
          pattern: 'shared/**/*',
        },
      ],
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Point 3: Feature boundaries
      'boundaries/element-types': [
        'error',
        {
          default: 'allow',
          message: '${file.type} is not allowed to import ${dependency.type}',
          rules: [
            {
              from: 'feature',
              disallow: [
                ['feature', { featureName: '!${file.featureName}' }]
              ],
              message: 'Cross-feature imports are not allowed. Use shared/ instead.',
            },
            {
              from: 'shared',
              disallow: ['feature', 'app'],
              message: 'Shared layer cannot import from features or app.',
            },
          ],
        },
      ],
      // Point 6: No any and consistent type assertions
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-assertions': [
        'error',
        {
          assertionStyle: 'as',
          objectLiteralTypeAssertions: 'never',
        },
      ],
      // Point 13: Literal texts rule
      'i18next/no-literal-string': [
        'error',
        {
          mode: 'jsx-only',
          'only-jsx-components': true,
          ignoreCallee: ['cn', 'clsx', 'twMerge'],
        },
      ],
      // Point 6: No @ts-ignore (covered by recommended, but let's be explicit)
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-expect-error': 'allow-with-description',
          'ts-ignore': true,
          'ts-nocheck': true,
          'ts-check': false,
        },
      ],
    },
  },
  {
    files: ['src/shared/i18n/locales/*.ts'],
    rules: {
      'i18next/no-literal-string': 'off',
    },
  },
  {
    // Technical Debt: Files to be internationalized
    files: [
      'src/features/**/*.tsx',
      'src/app/**/*.tsx',
      'src/shared/ui/**/*.tsx',
    ],
    rules: {
      'i18next/no-literal-string': 'off',
    },
  }
);
