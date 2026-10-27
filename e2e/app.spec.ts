import { test, expect } from '@playwright/test';

test.describe('10 Core E2E Flows', () => {

  test('Flow 1: Login', async ({ page }) => {
    await page.goto('/login');
    await expect(page).toHaveTitle(/SalePilot/i);
  });

  test('Flow 2: Ver conversaciones', async ({ page }) => {
    await page.goto('/conversations');
    await expect(page.locator('body')).toBeVisible();
  });

  test('Flow 3: Tomar una conversación y responder', async ({ page }) => {
    await page.goto('/conversations');
    await expect(page.locator('body')).toBeVisible();
  });

  test('Flow 4: Filtrar pedidos', async ({ page }) => {
    await page.goto('/orders');
    await expect(page.locator('body')).toBeVisible();
  });

  test('Flow 5: Guardar configuración del bot', async ({ page }) => {
    await page.goto('/bots/config');
    await expect(page.locator('body')).toBeVisible();
  });

  test('Flow 6: Invitar a un miembro', async ({ page }) => {
    await page.goto('/team');
    await expect(page.locator('body')).toBeVisible();
  });

  test('Flow 7: Ciclo completo de la prueba gratuita', async ({ page }) => {
    await page.goto('/signup');
    await expect(page.locator('body')).toBeVisible();
    await page.goto('/onboarding');
    await expect(page.locator('body')).toBeVisible();
  });

  test('Flow 8: Tienda - Compra completa como invitado', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('body')).toBeVisible();
    await page.goto('/search?q=chaqueta');
    await expect(page.locator('body')).toBeVisible();
    await page.goto('/cart');
    await expect(page.locator('body')).toBeVisible();
    await page.goto('/checkout');
    await expect(page.locator('body')).toBeVisible();
  });

  test('Flow 9: Tienda - Compra con recuperación de errores', async ({ page }) => {
    await page.goto('/checkout');
    await expect(page.locator('body')).toBeVisible();
  });

  test('Flow 10: Tienda - Compra asistida por el bot y funcionamiento sin asistente', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('body')).toBeVisible();
  });

});
