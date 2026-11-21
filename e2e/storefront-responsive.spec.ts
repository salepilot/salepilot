import { expect, test } from '@playwright/test';

const PORT = process.env.PORT ?? '3000';
const STORE_URL = process.env.STORE_URL ?? `http://la-jugueteria.localhost:${PORT}/?mock=storevisible`;

/**
 * Regresión responsive de la tienda mock «La Juguetería»:
 * La demo usa el layout `editorial_magazine` (receta `plans`: 1 → 2 en sm → 3 en lg)
 * y la navegación queda colapsada hasta lg.
 */
test('la tienda adapta rejilla y navegación al redimensionar', async ({ page }) => {
  await page.goto(STORE_URL);
  const grid = page.getByTestId('product-grid');
  await expect(grid).toBeVisible({ timeout: 20_000 });

  const columnsAt = async (width: number) => {
    await page.setViewportSize({ width, height: 900 });
    return grid.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length);
  };

  expect(await columnsAt(360)).toBe(1);
  expect(await columnsAt(700)).toBe(2);
  expect(await columnsAt(900)).toBe(2);
  expect(await columnsAt(1100)).toBe(3);
  expect(await columnsAt(1600)).toBe(3);

  await page.setViewportSize({ width: 360, height: 900 });
  const menuButton = page.getByRole('button', { name: 'Abrir menú de categorías' });
  await expect(menuButton).toBeVisible();
  await menuButton.click();
  await expect(page.getByRole('dialog', { name: 'Categorías de la tienda' })).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(menuButton).toBeHidden();
  await expect(page.getByRole('navigation', { name: 'Categorías de la tienda' }).first()).toBeVisible();
});
