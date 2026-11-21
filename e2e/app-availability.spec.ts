import { expect, test, type Page } from '@playwright/test';

/**
 * Disponibilidad real del servidor de Vite y navegación completa.
 *
 * - Comprueba que el puerto responde en localhost, 127.0.0.1 y 0.0.0.0 (host configurado en Vite).
 * - Verifica el fallback de la SPA en una ruta profunda.
 * - Recorre rutas públicas, el panel autenticado, redirecciones antiguas y la tienda.
 *
 * Ejecutar: `npx playwright test e2e/app-availability.spec.ts --project=chromium-desktop`
 */

const PORT = process.env.PORT ?? '3000';
const PANEL_ORIGIN = `http://localhost:${PORT}`;
const LOOPBACK_ORIGIN = `http://127.0.0.1:${PORT}`;
const WILDCARD_ORIGIN = `http://0.0.0.0:${PORT}`;
const STORE_ORIGIN = `http://la-jugueteria.localhost:${PORT}`;

const MOCK_EMAIL = 'carlos.mendoza@ejemplo.co';
const MOCK_PASSWORD = 'ClaveActual123';
const VIEWPORT = { width: 1280, height: 900 };

const PUBLIC_ROUTES = [
  { name: 'Entrada no autenticada', path: '/' },
  { name: 'Landing', path: '/landing' },
  { name: 'Login', path: '/login' },
  { name: 'Registro', path: '/signup' },
  { name: 'Recuperar contraseña', path: '/forgot-password' },
  { name: 'Restablecer contraseña', path: '/reset-password' },
  { name: 'Términos', path: '/terminos' },
  { name: 'Privacidad', path: '/privacidad' },
  { name: 'Invitación', path: '/accept-invitation' },
] as const;

const PANEL_ROUTES = [
  { name: 'Dashboard', path: '/dashboard' },
  { name: 'Bienvenida', path: '/bienvenida' },
  { name: 'Onboarding', path: '/onboarding' },
  { name: 'Métodos de acceso', path: '/acceso/metodos' },
  { name: 'Conversaciones', path: '/conversations' },
  { name: 'Nuevo lead', path: '/conversations/new' },
  { name: 'Conversación', path: '/conversations/conv_1000' },
  { name: 'Pedidos', path: '/orders' },
  { name: 'Pedido', path: '/orders/ord_2000' },
  { name: 'Reservas', path: '/bookings' },
  { name: 'Nueva reserva', path: '/bookings/new' },
  { name: 'Detalle de reserva', path: '/bookings/bk_seed_1' },
  { name: 'Catálogo', path: '/catalog' },
  { name: 'Nuevo producto', path: '/catalog/new' },
  { name: 'Producto', path: '/catalog/prod_1000' },
  { name: 'Editar producto', path: '/catalog/prod_1000/edit' },
  { name: 'Contactos', path: '/contacts' },
  { name: 'Nuevo contacto', path: '/contacts/new' },
  { name: 'Contacto', path: '/contacts/con_5000' },
  { name: 'Bot', path: '/bots' },
  { name: 'Configuración del bot', path: '/bots/config' },
  { name: 'Canales', path: '/channels' },
  { name: 'Conectar canal', path: '/channels/connect' },
  { name: 'Mi tienda', path: '/store-settings' },
  { name: 'Equipo', path: '/team' },
  { name: 'Invitar colaborador', path: '/team/invite' },
  { name: 'Plan', path: '/billing' },
  { name: 'Resultado de checkout', path: '/billing/checkout-result' },
  { name: 'Ayuda', path: '/help' },
  { name: 'Salud de la app', path: '/health' },
  { name: 'Catálogo de componentes', path: '/ui' },
  { name: 'Vista previa del catálogo', path: '/ui/preview' },
] as const;

const LEGACY_REDIRECTS = [
  { from: '/leads', to: '/contacts' },
  { from: '/bot', to: '/bots' },
  { from: '/settings', to: '/channels' },
  { from: '/subscription', to: '/billing' },
  { from: '/checkout/result', to: '/billing/checkout-result' },
] as const;

const STORE_ROUTES = [
  { name: 'Inicio de la tienda', path: '/?mock=storevisible' },
  { name: 'Categoría', path: '/c/bebes' },
  { name: 'Búsqueda', path: '/search?q=sonajero' },
  { name: 'Producto', path: '/p/taller-manualidades-ninos' },
  { name: 'Carrito', path: '/cart' },
  { name: 'Resultado de checkout', path: '/checkout/result' },
  { name: 'Política de envíos', path: '/politicas/shipping' },
  { name: 'Política de devoluciones', path: '/politicas/returns' },
  { name: 'Tienda: página no encontrada', path: '/producto-inexistente' },
] as const;

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const collectPageErrors = (page: Page): string[] => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
};

const waitForApp = async (page: Page, container = '#root'): Promise<void> => {
  await page.waitForFunction(
    (selector) => (document.querySelector(selector)?.childElementCount ?? 0) > 0,
    container,
    { timeout: 20_000 },
  );
};

const login = async (page: Page): Promise<void> => {
  await page.goto(`${PANEL_ORIGIN}/login`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('textbox', { name: /correo electrónico/i }).fill(MOCK_EMAIL);
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await page.locator('input[autocomplete="current-password"]').fill(MOCK_PASSWORD);
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page.locator('#main-content h1')).toBeVisible({ timeout: 20_000 });
};

/** Navegación interna: conserva el token en memoria, como el uso real del panel. */
const pushPath = async (page: Page, path: string): Promise<void> => {
  await page.evaluate((nextPath) => {
    window.history.pushState({}, '', nextPath);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
  await expect(page).toHaveURL(new RegExp(`${escapeRegExp(path)}$`));
};

const navigatePanel = async (page: Page, path: string): Promise<void> => {
  await pushPath(page, path);
  await expect(page.locator('#main-content')).toBeVisible({ timeout: 20_000 });
};

test.describe('Disponibilidad y navegación de la aplicación', () => {
  test.describe.configure({ mode: 'serial', timeout: 240_000 });

  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium-desktop', 'Un solo motor; el ancho lo fija el test.');
  });

  test('el puerto de Vite responde en localhost, 127.0.0.1 y 0.0.0.0', async ({ request }) => {
    for (const origin of [PANEL_ORIGIN, LOOPBACK_ORIGIN, WILDCARD_ORIGIN]) {
      const response = await request.get(`${origin}/login`);
      expect(response.status(), `GET ${origin}/login`).toBe(200);
      expect(response.headers()['content-type'], `Content-Type de ${origin}`).toContain('text/html');
      const html = await response.text();
      expect(html, `HTML de ${origin}`).toContain('id="root"');
      expect(html, `HTML de ${origin}`).toContain('SalePilot');
    }

    // Ruta profunda: Vite debe devolver el index y dejar que React Router resuelva.
    const deep = await request.get(`${PANEL_ORIGIN}/conversations/conv_1000`);
    expect(deep.status()).toBe(200);
    expect(await deep.text()).toContain('id="root"');
  });

  test('las rutas públicas cargan y renderizan contenido', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    const pageErrors = collectPageErrors(page);

    for (const route of PUBLIC_ROUTES) {
      const response = await page.goto(`${PANEL_ORIGIN}${route.path}`);
      expect(response?.status(), route.name).toBe(200);
      await waitForApp(page);
      await expect(page.locator('h1').first(), route.name).toBeVisible({ timeout: 20_000 });
    }

    expect(pageErrors, `Errores de página en rutas públicas: ${pageErrors.join(' | ')}`).toEqual([]);
  });

  test('toda la navegación del panel responde con una pantalla válida', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await login(page);
    const pageErrors = collectPageErrors(page);

    for (const route of PANEL_ROUTES) {
      // Bienvenida y la vista previa del catálogo tienen marcos propios, sin el `#main-content` del panel.
      if (route.path === '/ui/preview') {
        await pushPath(page, route.path);
        await expect(page.locator('body'), route.name).toBeVisible();
        continue;
      }

      // Bienvenida y Onboarding redirigen a `/dashboard` cuando el servidor informa que ya terminaron, y
      // lo hacen en cuanto carga ese estado. Se espera a que la redirección se asiente: si no, cae sobre
      // la ruta siguiente del recorrido (p. ej. `/contacts`) y la prueba falla de forma intermitente.
      if (route.path === '/bienvenida' || route.path === '/onboarding') {
        await page.evaluate((nextPath) => {
          window.history.pushState({}, '', nextPath);
          window.dispatchEvent(new PopStateEvent('popstate'));
        }, route.path);
        await page.waitForURL(/\/dashboard$/, { timeout: 15_000 }).catch(() => undefined);
        await expect(page.locator('body'), route.name).toBeVisible();
        continue;
      }

      // El editor del bot va a pantalla completa: su <h1> está en la cabecera, fuera de `#main-content`.
      const isFullScreenEditor = route.path === '/bots/config';
      if (isFullScreenEditor) {
        await pushPath(page, route.path);
        await expect(page.locator('#main-content'), route.name).toBeVisible({ timeout: 20_000 });
      } else {
        await navigatePanel(page, route.path);
      }
      const heading = isFullScreenEditor ? page.getByRole('heading', { level: 1 }).first() : page.locator('#main-content h1').first();
      if (isFullScreenEditor || (await heading.count())) {
        await expect(heading, route.name).toBeVisible();
        await expect(heading, route.name).not.toHaveText(/no tienes permiso|no encontrada|no encontramos|acceso denegado/i);
      }
    }

    expect(pageErrors, `Errores de página en el panel: ${pageErrors.join(' | ')}`).toEqual([]);
  });

  test('las rutas antiguas redirigen a su destino actual', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await login(page);

    for (const redirect of LEGACY_REDIRECTS) {
      await navigatePanel(page, redirect.from);
      await expect(page, `${redirect.from} → ${redirect.to}`).toHaveURL(new RegExp(`${escapeRegExp(redirect.to)}$`));
    }
  });

  test('el 404 del panel muestra la pantalla de no encontrada', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    await login(page);

    await navigatePanel(page, '/pagina-inexistente');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/no encontrada/i);
  });

  test('la tienda en su host propio navega por todas las pantallas públicas', async ({ page }) => {
    await page.setViewportSize(VIEWPORT);
    const pageErrors = collectPageErrors(page);

    for (const route of STORE_ROUTES) {
      const response = await page.goto(`${STORE_ORIGIN}${route.path}`);
      expect(response?.status(), route.name).toBe(200);
      await waitForApp(page);
      await expect(page.locator('h1').first(), route.name).toBeVisible({ timeout: 20_000 });
    }

    expect(pageErrors, `Errores de página en la tienda: ${pageErrors.join(' | ')}`).toEqual([]);
  });
});
