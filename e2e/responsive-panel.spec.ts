import { expect, test, type Page } from '@playwright/test';

/**
 * Auditoría responsive del panel y las pantallas públicas de acceso (tarea O1).
 *
 * - Recorre cada pantalla a 360, 640, 768, 1024, 1280 y 1536 px.
 * - Falla si la página o el área de contenido del panel desbordan en horizontal.
 * - Inicia sesión con el usuario de los mocks por la UI: el token vive en memoria,
 *   así que la navegación posterior es interna (history + popstate) y no recarga.
 *
 * Ejecutar: `npm run test:e2e -- responsive-panel`
 */

const WIDTHS = [360, 640, 768, 1024, 1280, 1536] as const;
const VIEWPORT_HEIGHT = 900;
/** La ficha del bot tiene cinco pestañas; cada una se mide por separado. */
const BOT_CONFIG_TABS = ['identity', 'rules', 'handoff', 'replies', 'guardrails'] as const;

/** Usuario de los mocks: `POST /auth/login` acepta cualquier correo y contraseña no vacíos. */
const MOCK_EMAIL = 'carlos.mendoza@ejemplo.co';
const MOCK_PASSWORD = 'ClaveActual123';

type Screen = {
  name: string;
  path: string;
};

/** Pantallas públicas: se visitan antes de iniciar sesión (las de acceso redirigen si hay sesión). */
const PUBLIC_SCREENS: Screen[] = [
  { name: 'Landing de marketing', path: '/landing' },
  { name: 'Acceso: login', path: '/login' },
  { name: 'Acceso: registro', path: '/signup' },
  { name: 'Acceso: recuperar contraseña', path: '/forgot-password' },
  { name: 'Acceso: restablecer contraseña', path: '/reset-password' },
  { name: 'Términos', path: '/terminos' },
  { name: 'Privacidad', path: '/privacidad' },
];

/** Pantallas del panel. Los ids son los de las fixtures del mock. */
const PANEL_SCREENS: Screen[] = [
  { name: 'Dashboard', path: '/dashboard' },
  { name: 'Conversaciones', path: '/conversations' },
  { name: 'Nuevo lead', path: '/conversations/new' },
  { name: 'Conversación', path: '/conversations/conv_1000' },
  { name: 'Pedidos', path: '/orders' },
  { name: 'Pedido', path: '/orders/ord_2000' },
  { name: 'Catálogo', path: '/catalog' },
  { name: 'Nuevo producto', path: '/catalog/new' },
  { name: 'Producto', path: '/catalog/prod_1000' },
  { name: 'Editar producto', path: '/catalog/prod_1000/edit' },
  { name: 'Contactos', path: '/contacts' },
  { name: 'Nuevo contacto', path: '/contacts/new' },
  { name: 'Contacto', path: '/contacts/con_5000' },
  { name: 'Bot', path: '/bots' },
  { name: 'Configuración del bot', path: '/bots/config' },
  { name: 'Probar bot', path: '/bots/config/probar' },
  { name: 'Canales', path: '/channels' },
  { name: 'Conectar canal', path: '/channels/connect' },
  { name: 'Mi tienda', path: '/store-settings' },
  { name: 'Equipo', path: '/team' },
  { name: 'Invitar colaborador', path: '/team/invite' },
  { name: 'Plan', path: '/billing' },
  { name: 'Ayuda', path: '/help' },
  { name: 'Salud de la app', path: '/health' },
  { name: 'Onboarding', path: '/onboarding' },
  { name: 'Métodos de acceso', path: '/acceso/metodos' },
  { name: 'Catálogo de componentes', path: '/ui' },
  { name: 'Página no encontrada (404)', path: '/pagina-inexistente' },
];

type OverflowReport = {
  route: string;
  screen: string;
  pageOverflow: number;
  contentOverflow: number;
  offenders: string[];
};

/** Ancho del viewport y del área de contenido frente a su contenido real. */
const measureOverflow = (page: Page): Promise<Omit<OverflowReport, 'screen' | 'route'>> =>
  page.evaluate(() => {
    const root = document.documentElement;
    const content = document.querySelector<HTMLElement>('#main-content');
    const horizontalOverflow = (element: HTMLElement): number => Math.max(0, element.scrollWidth - element.clientWidth);

    const offenders = Array.from(document.querySelectorAll<HTMLElement>('body *'))
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        const style = window.getComputedStyle(element);
        return rect.width > 0 && style.position !== 'fixed' && rect.right > root.clientWidth + 1;
      })
      .slice(0, 5)
      .map((element) => {
        const id = element.id ? `#${element.id}` : '';
        const testId = element.dataset.testid ? `[data-testid="${element.dataset.testid}"]` : '';
        const className = typeof element.className === 'string' ? element.className.trim().split(/\s+/).slice(0, 3).join(' ') : '';
        return `${element.tagName.toLowerCase()}${id}${testId}${className ? ` (${className})` : ''}`;
      });

    return {
      pageOverflow: horizontalOverflow(root),
      contentOverflow: content ? horizontalOverflow(content) : 0,
      offenders,
    };
  });

const settle = async (page: Page): Promise<void> => {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
  await expect(page.locator('[role="status"][aria-busy="true"]')).toHaveCount(0, { timeout: 20_000 });
  await page.waitForTimeout(250);
};

const checkScreen = async (page: Page, screen: Screen, width: number, violations: OverflowReport[]): Promise<void> => {
  const { pageOverflow, contentOverflow, offenders } = await measureOverflow(page);
  if (pageOverflow > 1 || contentOverflow > 1) {
    violations.push({ screen: screen.name, route: screen.path, pageOverflow, contentOverflow, offenders });
  }
  expect
    .soft(
      pageOverflow <= 1 && contentOverflow <= 1,
      `${screen.name} (${screen.path}) desborda a ${width} px: página ${pageOverflow} px, contenido ${contentOverflow} px.` +
        (offenders.length > 0 ? ` Elementos: ${offenders.join(', ')}` : ''),
    )
    .toBe(true);
};

const loginWithMockUser = async (page: Page): Promise<void> => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('textbox', { name: /correo electrónico/i }).fill(MOCK_EMAIL);
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await page.locator('input[autocomplete="current-password"]').fill(MOCK_PASSWORD);
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page.locator('#main-content')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#main-content h1')).toBeVisible({ timeout: 20_000 });
};

/** Navegación interna sin recargar: conserva el token en memoria. */
const navigateInApp = async (page: Page, path: string): Promise<void> => {
  await page.evaluate((nextPath) => {
    window.history.pushState({}, '', nextPath);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
  // El editor del bot es a pantalla completa: su h1 vive en el encabezado, fuera de #main-content.
  await expect(page.locator('h1').first()).toBeVisible({ timeout: 20_000 });
};

test.describe('Responsive del panel y las pantallas públicas', () => {
  // Cada ancho recorre las pantallas públicas y las del panel; 30 s no alcanzan.
  test.describe.configure({ mode: 'serial', timeout: 180_000 });

  test.beforeEach(({}, testInfo) => {
    // El test fija los seis anchos; basta un motor para medirlos.
    test.skip(testInfo.project.name !== 'chromium-desktop', 'Un solo proyecto; el ancho lo fija el test.');
  });

  for (const width of WIDTHS) {
    test(`sin scroll horizontal a ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: VIEWPORT_HEIGHT });
      const violations: OverflowReport[] = [];

      for (const screen of PUBLIC_SCREENS) {
        await page.goto(screen.path);
        await expect(page.locator('h1').first()).toBeVisible({ timeout: 20_000 });
        await settle(page);
        await checkScreen(page, screen, width, violations);
      }

      await loginWithMockUser(page);

      for (const screen of PANEL_SCREENS) {
        await navigateInApp(page, screen.path);
        await expect(page).toHaveURL(new RegExp(`${screen.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`));
        await settle(page);
        await checkScreen(page, screen, width, violations);

        // La pestaña inicial no representa a las demás: se recorren todas a cada ancho.
        if (screen.path === '/bots/config') {
          for (const tab of BOT_CONFIG_TABS) {
            const tabPath = `/bots/config?tab=${tab}`;
            await navigateInApp(page, tabPath);
            await settle(page);
            await checkScreen(page, { name: `Configuración del bot (${tab})`, path: tabPath }, width, violations);
          }
        }
      }

      expect(
        violations,
        `Pantallas con scroll horizontal a ${width} px:\n${violations
          .map((v) => `- ${v.screen} (${v.route}): página ${v.pageOverflow} px, contenido ${v.contentOverflow} px`)
          .join('\n')}`,
      ).toEqual([]);
    });
  }
});
