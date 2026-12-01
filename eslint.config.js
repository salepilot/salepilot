import js from '@eslint/js';
import typescriptEslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import boundaries from 'eslint-plugin-boundaries';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import i18next from 'eslint-plugin-i18next';

export default typescriptEslint.config(
  js.configs.recommended,
  ...typescriptEslint.configs.recommended,
  {
    plugins: {
      'react-hooks': reactHooks,
      'boundaries': boundaries,
      'jsx-a11y': jsxA11y,
      'i18next': i18next,
    },
    languageOptions: {
      parserOptions: {
        // Incluye también los mocks: `tsconfig.json` los excluye del build, pero ESLint debe poder analizarlos.
        project: ['./tsconfig.eslint.json'],
      },
    },
    settings: {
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
      // Accesibilidad estática (WCAG 2.2 AA): el conjunto recomendado de jsx-a11y en todo el código de src.
      ...jsxA11y.flatConfigs.recommended.rules,
      // `list-style: none` quita la semántica de lista en Safari/VoiceOver: en esas listas el rol explícito es intencional.
      'jsx-a11y/no-redundant-roles': ['error', { ul: ['list'], ol: ['list'] }],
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
                ['feature', { featureName: '!${file.featureName}' }],
                'app',
              ],
              message: 'Una feature no importa de otra feature ni de app. Usa shared/.',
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
          mode: 'all',
          // Rutas internas y símbolos no son texto visible; el resto de cadenas sigue en modo estricto.
          words: { exclude: [/^[0-9!-/:-@[-`{-~]+$/, /^\/[\w\-/:.?=&#]*$/] },
          ignoreCallee: ['cn', 'clsx', 'twMerge', 'apiClient.POST', 'apiClient.GET', 'apiClient.PATCH', 'apiClient.PUT', 'apiClient.DELETE', 'z.string', 'z.enum', 'z.object', 'http.get', 'http.post', 'http.put', 'http.patch', 'http.delete', 'HttpResponse.json', 'analytics.track', 'setAttribute', 'getAttribute', 'removeAttribute', 'hasAttribute', 'querySelector', 'setProperty', 'removeProperty', 'matchMedia', 'getEntriesByType', 'Intl.NumberFormat', 'Intl.DateTimeFormat', 'Intl.RelativeTimeFormat', 'Intl.PluralRules', 'classList.toggle', 'sessionStorage.getItem', 'queryClient.invalidateQueries', 'queryClient.setQueryData', 'queryClient.getQueryData', /.(setAttribute|getAttribute|removeAttribute|hasAttribute|querySelector|setProperty|removeProperty|createPolicy|subscribe)$/],
          // Nombres técnicos (DOM, URL, Intl, Query): no son texto visible. Los textos de interfaz siguen en modo estricto.
          ignoreCallee2: [],
          ignoreAttribute: ['aria-hidden', 'className', 'style', 'type', 'method', 'role', 'aria-label', 'aria-describedby', 'data-testid', 'name', 'id', 'key', 'path', 'src', 'href', 'target', 'rel', 'alt', 'lang', 'to', 'icon'],
          ignoreProperty: ['className', 'style', 'type', 'method', 'role', 'name', 'id', 'key', 'path', 'src', 'href', 'target', 'rel', 'alt', 'lang', 'contentType', 'to', 'icon'],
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
    // Archivos que solo contienen identificadores (rutas, claves de caché, constantes), nunca texto visible.
    files: ['src/app/router/paths.ts', 'src/shared/config/securityHeaders.ts', 'src/**/queryKeys.ts', 'src/**/*.constants.ts', 'src/**/*.styles.ts'],
    rules: {
      'i18next/no-literal-string': 'off',
    },
  },
  {
    // Motor OS 2.0: ids de sección, claves de ajuste, tipos de bloque y códigos de validación. Los textos
    // visibles siguen saliendo de shared/i18n mediante `t()` y `labelKey`/`nameKey`.
    files: ['src/shared/storefront-theme/os2/**/*'],
    rules: {
      'i18next/no-literal-string': 'off',
    },
  },
  {
    files: ['src/shared/i18n/locales/*.ts','src/shared/commerce/legal.ts', 'src/shared/realtime/mockClient.ts', 'src/shared/api/excludeMswPlugin.ts', 'src/mocks/**/*', 'src/test/**/*', '**/*.test.tsx', '**/*.test.ts'],
    rules: {
      'i18next/no-literal-string': 'off',
    },
  },
  {
    // Frontera de seguridad del Control Plane (regla 2026-11-18): el panel y la tienda (src/**) nunca importan de
    // apps/admin ni de @salepilot/auth-rbac (roles y permisos del plano privilegiado). La regla inversa vive en
    // apps/admin/eslint.config.js. Aplica también a pruebas y mocks.
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@salepilot/auth-rbac', '@salepilot/auth-rbac/*', '@salepilot/admin', '@salepilot/admin/*', '**/apps/admin', '**/apps/admin/**'],
              message: 'El panel y la tienda no importan del Control Plane (apps/admin) ni de @salepilot/auth-rbac.',
            },
          ],
        },
      ],
    },
  },
  {
    // Regla de etiquetas (docs/decisiones.md, 1B): fuera de shared/ui los iconos se usan con <Icon name="..." />
    // o <IconButton>, nunca importando lucide-react. Los tipos se permiten.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/shared/ui/**', 'src/test/**', 'src/mocks/**'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'lucide-react',
              allowTypeImports: true,
              message: 'Usa <Icon name="..." /> o <IconButton> de @/shared/ui; lucide-react solo se importa dentro de shared/ui.',
            },
          ],
          patterns: [
            {
              group: ['lucide-react/*'],
              message: 'Usa <Icon name="..." /> o <IconButton> de @/shared/ui.',
            },
            {
              group: ['@salepilot/api', '@salepilot/api/*', '**/apps/api/**'],
              message: 'El front no importa de apps/api. Lo compartido vive en packages/*.',
            },
          ],
        },
      ],
    },
  },
);
