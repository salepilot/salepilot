import js from '@eslint/js';
import typescriptEslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import boundaries from 'eslint-plugin-boundaries';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import i18next from 'eslint-plugin-i18next';

/**
 * Reglas de apps/admin: las del panel (estricto, sin any, textos desde el catálogo, features aisladas) más la
 * FRONTERA DE SEGURIDAD: el Control Plane no importa del panel (`src/**`) ni de la tienda (`apps/store`), y
 * `lucide-react` solo se usa dentro de `packages/ui`. La regla inversa (el panel no importa de aquí) vive en el
 * eslint.config.js de la raíz.
 */
export default typescriptEslint.config(
  { ignores: ['dist', 'node_modules'] },
  js.configs.recommended,
  ...typescriptEslint.configs.recommended,
  {
    plugins: { 'react-hooks': reactHooks, boundaries, 'jsx-a11y': jsxA11y, i18next },
    languageOptions: { parserOptions: { project: ['./tsconfig.json'], tsconfigRootDir: import.meta.dirname } },
    settings: {
      'boundaries/elements': [
        { type: 'app', pattern: 'app/**/*' },
        { type: 'feature', pattern: 'features/*/**/*', capture: ['featureName'] },
        { type: 'shared', pattern: 'shared/**/*' },
      ],
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.configs.recommended.rules,
      'boundaries/element-types': [
        'error',
        {
          default: 'allow',
          rules: [
            { from: 'feature', disallow: [['feature', { featureName: '!${file.featureName}' }]], message: 'Una feature no importa de otra: usa shared/.' },
            { from: 'shared', disallow: ['feature', 'app'], message: 'shared no importa de features ni de app.' },
          ],
        },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'as', objectLiteralTypeAssertions: 'never' }],
      '@typescript-eslint/ban-ts-comment': ['error', { 'ts-expect-error': 'allow-with-description', 'ts-ignore': true, 'ts-nocheck': true }],
      'no-console': 'error',
      'no-restricted-syntax': [
        'error',
        { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: 'Prohibido dangerouslySetInnerHTML.' },
        { selector: "JSXOpeningElement[name.name='style']", message: 'Sin etiquetas <style>: los estilos van en CSS o con tokens.' },
      ],
      'i18next/no-literal-string': [
        'error',
        {
          mode: 'all',
          words: { exclude: [/^[0-9!-/:-@[-`{-~]+$/, /^\/[\w\-/:.?=&#]*$/] },
          // i18next/no-literal-string v6: `callees`, `jsx-attributes` y `object-properties` (antes ignoreCallee, ignoreAttribute e ignoreProperty).
          callees: { exclude: ['tKey', 'cn', 'clsx', 'z.string', 'z.enum', 'z.object', 'z.literal', 'z.email', 'http.get', 'http.post', 'HttpResponse.json', 'cpClient.POST', 'cpClient.GET', 'setAttribute', 'getAttribute', 'querySelector', 'setProperty', 'matchMedia', 'addEventListener', 'removeEventListener', 'localStorage.getItem', 'localStorage.setItem', 'classList.toggle', 'getElementById', 'headers.get', 'params.get', 'Intl.NumberFormat', 'Intl.DateTimeFormat'] },
          'jsx-attributes': { exclude: ['aria-hidden', 'aria-live', 'aria-current', 'aria-pressed', 'aria-expanded', 'aria-controls', 'aria-labelledby', 'aria-busy', 'className', 'style', 'type', 'method', 'role', 'data-testid', 'data-environment', 'name', 'id', 'key', 'path', 'src', 'href', 'target', 'rel', 'lang', 'to', 'icon', 'inputMode', 'autoComplete', 'htmlFor', 'value', 'size', 'variant', 'tooltipPosition', 'position', 'headingLevel', 'as'] },
          'object-properties': { exclude: ['className', 'style', 'type', 'method', 'role', 'name', 'id', 'key', 'path', 'src', 'href', 'target', 'rel', 'lang', 'to', 'icon', 'code', 'status'] },
        },
      ],
    },
  },
  {
    // Frontera de seguridad del Control Plane (regla 2026-11-18). El alias `@/` es de esta app.
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'lucide-react', allowTypeImports: true, message: 'Usa <Icon name="..." /> o <IconButton> de @salepilot/ui; lucide-react solo se importa dentro de packages/ui.' },
          ],
          patterns: [
            { group: ['lucide-react/*'], message: 'Usa <Icon name="..." /> o <IconButton> de @salepilot/ui.' },
            {
              group: ['**/../../../src', '**/../../../src/**', '../../../../src/**', '../../../../../src/**', '../../../../../../src/**', '../../../src/**', '../../../../src', '../../../../../src'],
              message: 'apps/admin no importa del panel ni de la tienda (src/**). Lo compartido vive en packages/*.',
            },
            { group: ['**/apps/store', '**/apps/store/**', '@salepilot/store', '@salepilot/store/*'], message: 'apps/admin no importa de apps/store.' },
            { group: ['@salepilot/api', '@salepilot/api/*', '**/apps/api/**'], message: 'El front no importa de apps/api. Lo compartido vive en packages/*.' },
          ],
        },
      ],
    },
  },
  {
    // Archivos de identificadores, rutas y constantes (sin texto visible), y de pruebas y mocks.
    files: ['src/**/*.constants.ts', 'src/**/*.styles.ts', 'src/mocks/**/*', 'src/test/**/*', 'src/**/*.test.{ts,tsx}', 'src/shared/i18n/locales/*.ts', 'src/shared/api/**/*.ts', 'src/shared/config/**/*.ts', 'security/**/*.ts'],
    rules: { 'i18next/no-literal-string': 'off', 'no-restricted-syntax': 'off' },
  },
);
