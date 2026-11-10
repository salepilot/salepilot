import { describe, expect, it } from 'vitest';
import {
  PREVIEW_CATEGORY_SLUG_PREFIX,
  PREVIEW_NOT_FOUND_PATH,
  PREVIEW_PRODUCT_SLUG_PREFIX,
  STORE_PREVIEW_NAVIGATE,
  isStorePreviewNavigateMessage,
} from '@/shared/storefront-theme';
import { TASK_PREVIEW_PATH } from '@/features/store-settings/model/appearanceTasks.constants';

const message = (path: unknown) => ({ type: STORE_PREVIEW_NAVIGATE, path });

describe('Puente de la vista previa: mensaje de navegación', () => {
  it.each(['/', '/search', '/cart', '/search?q=sonajero', '/c/preview-cat-1', '/p/preview-1', PREVIEW_NOT_FOUND_PATH])(
    'acepta la ruta interna %s',
    (path) => {
      expect(isStorePreviewNavigateMessage(message(path))).toBe(true);
    },
  );

  it.each([
    ['con doble barra', '//otro.com/ruta'],
    ['con esquema', 'https://otro.com'],
    ['con javascript', 'javascript:alert(1)'],
    ['sin barra inicial', 'search'],
    ['con espacios', '/una ruta'],
    ['con etiquetas', '/<script>'],
    ['demasiado larga', `/${'a'.repeat(201)}`],
    ['vacía', ''],
  ])('rechaza una ruta %s', (_label, path) => {
    expect(isStorePreviewNavigateMessage(message(path))).toBe(false);
  });

  it('rechaza mensajes sin ruta, con ruta que no es texto o de otro tipo', () => {
    expect(isStorePreviewNavigateMessage({ type: STORE_PREVIEW_NAVIGATE })).toBe(false);
    expect(isStorePreviewNavigateMessage(message(42))).toBe(false);
    expect(isStorePreviewNavigateMessage(message(null))).toBe(false);
    expect(isStorePreviewNavigateMessage({ type: 'otro', path: '/' })).toBe(false);
    expect(isStorePreviewNavigateMessage(null)).toBe(false);
    expect(isStorePreviewNavigateMessage('/')).toBe(false);
  });

  it('cada tarea de página de sistema apunta a una ruta que el puente acepta', () => {
    expect(TASK_PREVIEW_PATH.product).toBe(`/p/${PREVIEW_PRODUCT_SLUG_PREFIX}1`);
    expect(TASK_PREVIEW_PATH.collection).toBe(`/c/${PREVIEW_CATEGORY_SLUG_PREFIX}1`);
    expect(TASK_PREVIEW_PATH.search).toBe('/search');
    expect(TASK_PREVIEW_PATH.cart).toBe('/cart');
    expect(TASK_PREVIEW_PATH.not_found).toBe(PREVIEW_NOT_FOUND_PATH);

    for (const path of Object.values(TASK_PREVIEW_PATH)) {
      expect(isStorePreviewNavigateMessage(message(path))).toBe(true);
    }
  });

  it('las tareas que afectan a toda la tienda no mueven la vista previa', () => {
    for (const task of ['colors', 'type', 'logo', 'template', 'purchase'] as const) {
      expect(TASK_PREVIEW_PATH[task]).toBeUndefined();
    }
  });
});
