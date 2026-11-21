import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { SessionProvider } from '@/features/auth';
import { AppRoutes } from '@/app/App';
import { hasTenantsParams, parseTenantsParams, toTenantsSearch } from '@/features/tenants/lib/tenantsParams';
import { MOCK_PASSWORD, MOCK_TOTP_CODE } from '@/mocks/accounts';
import { server } from '@/mocks/server';
import { setScenarios } from '@/mocks/scenarios';
import { allTenants } from '@/mocks/tenantsDb';
import { ThemeProvider } from '@/shared/theme';

const LIST_PATH = '/cp/tenants';
const REASON = 'Pagos en disputa con la pasarela';

describe('parámetros de la URL del listado', () => {
  it('sin parámetros: orden por alta descendente, página 1, sin búsqueda ni estado', () => {
    expect(parseTenantsParams(new URLSearchParams())).toEqual({ q: '', status: null, sort: 'createdAt', dir: 'desc', page: 1 });
  });

  it('corrige a su valor por defecto todo parámetro inválido, sin lanzar', () => {
    const params = parseTenantsParams(new URLSearchParams(`status=otro&sort=otro&dir=sideways&page=-3&q=${'x'.repeat(101)}`));
    expect(params).toEqual({ q: '', status: null, sort: 'createdAt', dir: 'desc', page: 1 });
    expect(parseTenantsParams(new URLSearchParams('page=abc')).page).toBe(1);
    expect(parseTenantsParams(new URLSearchParams('page=2.5')).page).toBe(1);
  });

  it('lee un enlace válido y lo reproduce idéntico', () => {
    const input = new URLSearchParams('q=alfa&status=trial&sort=name&dir=asc&page=2');
    const params = parseTenantsParams(input);
    expect(params).toEqual({ q: 'alfa', status: 'trial', sort: 'name', dir: 'asc', page: 2 });
    expect(toTenantsSearch(params).toString()).toBe(input.toString());
  });

  it('omite los valores por defecto y conserva parámetros ajenos como mock', () => {
    const base = new URLSearchParams('mock=slow&status=active');
    expect(toTenantsSearch(parseTenantsParams(new URLSearchParams()), base).toString()).toBe('mock=slow');
    expect(hasTenantsParams(new URLSearchParams('mock=slow'))).toBe(false);
    expect(hasTenantsParams(new URLSearchParams('q=a'))).toBe(true);
  });
});

describe('base simulada de negocios', () => {
  it('tiene 40 negocios con estados variados, identificadores únicos y sin datos de personas', () => {
    const tenants = allTenants();
    expect(tenants).toHaveLength(40);
    expect(new Set(tenants.map((tenant) => tenant.id)).size).toBe(40);
    expect(new Set(tenants.map((tenant) => tenant.status))).toEqual(new Set(['active', 'trial', 'suspended']));
    for (const tenant of tenants) {
      expect(tenant.ownerContactMasked).toMatch(/^.\*\*\*@/);
      expect(tenant.status === 'suspended').toBe(tenant.suspendedAt !== null && tenant.suspendedReason !== null && tenant.suspendedByRole !== null);
    }
  });
});

const type = async (element: HTMLElement, value: string): Promise<void> => {
  await act(async () => {
    fireEvent.change(element, { target: { value } });
  });
};
const click = async (element: HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.click(element);
  });
};

const Location = () => {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
};

const requests: Array<{ method: string; path: string; search: string }> = [];
const onStart = ({ request }: { request: Request }): void => {
  const url = new URL(request.url);
  if (url.pathname.includes('/cp/tenants')) requests.push({ method: request.method, path: url.pathname.replace('/api/v1', ''), search: url.search });
};
beforeEach(() => {
  server.events.on('request:start', onStart);
});
afterEach(() => {
  server.events.removeListener('request:start', onStart);
  requests.length = 0;
  setScenarios(null);
});

const lists = (): typeof requests => requests.filter((entry) => entry.method === 'GET' && entry.path === LIST_PATH);
const posts = (): typeof requests => requests.filter((entry) => entry.method === 'POST');

const openAt = async (email: string, path: string): Promise<void> => {
  render(
    <ThemeProvider>
      <SessionProvider>
        <MemoryRouter initialEntries={[`/acceso?volver=${encodeURIComponent(path)}`]}>
          <AppRoutes />
          <Location />
        </MemoryRouter>
      </SessionProvider>
    </ThemeProvider>,
  );
  await type(await screen.findByLabelText(/^Correo/), email);
  await type(screen.getByLabelText(/^Contraseña/), MOCK_PASSWORD);
  await click(screen.getByRole('button', { name: 'Continuar' }));
  await type(await screen.findByLabelText(/Código de verificación/), MOCK_TOTP_CODE);
  await click(screen.getByRole('button', { name: 'Verificar y entrar' }));
};

describe('pantalla Negocios (/negocios)', () => {
  it('muestra el listado con UNA petición, contador honesto y título propio', async () => {
    await openAt('super@salepilot.test', '/negocios');
    expect(await screen.findByRole('heading', { level: 1, name: 'Negocios' })).toBeInTheDocument();
    expect(await screen.findByText('Mostrando 25 de 40')).toBeInTheDocument();
    expect(document.title).toBe('Negocios · SalePilot Control Plane');
    expect(lists()).toHaveLength(1);
    expect(lists()[0]?.search).toContain('pageSize=25');
    // Sin datos de personas: solo el correo enmascarado, y ningún botón de revelar ni de copiar.
    expect(screen.queryByRole('button', { name: /revelar|copiar/i })).not.toBeInTheDocument();
  });

  it('por debajo de xl hay selector de orden (sin tabla) y el orden viaja en la URL', async () => {
    await openAt('super@salepilot.test', '/negocios');
    await screen.findByText('Mostrando 25 de 40');
    await type(screen.getByLabelText('Ordenar por'), 'name:asc');
    await waitFor(() => expect(screen.getByTestId('location').textContent).toContain('sort=name&dir=asc'));
  });

  it('la fecha de alta sale en America/Bogota, igual que en la ficha', async () => {
    await openAt('super@salepilot.test', '/negocios');
    await screen.findByText('Mostrando 25 de 40');
    const first = allTenants().slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    const expected = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', dateStyle: 'medium' }).format(new Date(first?.createdAt ?? ''));
    expect(screen.getAllByText(expected).length).toBeGreaterThan(0);
  });

  it('la búsqueda espera 300 ms, lanza UNA petición por cambio y queda en la URL con replace', async () => {
    await openAt('super@salepilot.test', '/negocios');
    await screen.findByText('Mostrando 25 de 40');
    const input = screen.getByLabelText('Buscar negocio');
    await type(input, 'a');
    await type(input, 'al');
    await type(input, 'alfa');
    expect(lists()).toHaveLength(1);
    await waitFor(() => expect(lists()).toHaveLength(2), { timeout: 2000 });
    expect(lists()[1]?.search).toContain('q=alfa');
    expect(screen.getByTestId('location').textContent).toContain('q=alfa');
    expect(await screen.findByText('Mostrando 1 de 1')).toBeInTheDocument();
  });

  it('un filtro sin resultados muestra el vacío con acción «Limpiar filtros», distinto de un error', async () => {
    await openAt('super@salepilot.test', '/negocios?q=zzzzzz');
    expect(await screen.findByText('No hay negocios con esos filtros')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    // La acción del vacío es la última de las dos (la otra vive en la barra de filtros).
    const clearButtons = screen.getAllByRole('button', { name: 'Limpiar filtros' });
    await click(clearButtons[clearButtons.length - 1] as HTMLElement);
    expect(await screen.findByText('Mostrando 25 de 40')).toBeInTheDocument();
    expect(screen.getByTestId('location').textContent).not.toContain('q=');
  });

  it('el estado y la página viajan en la URL y cambian de página con UNA petición', async () => {
    await openAt('super@salepilot.test', '/negocios?status=active');
    await screen.findByText(/Mostrando \d+ de \d+/);
    expect(lists()[0]?.search).toContain('status=active');
    const total = Number(/de (\d+)/.exec(screen.getByText(/Mostrando/).textContent ?? '')?.[1]);
    if (total > 25) {
      await click(screen.getByRole('button', { name: 'Página siguiente' }));
      await waitFor(() => expect(lists()).toHaveLength(2));
      expect(screen.getByTestId('location').textContent).toContain('page=2');
    }
  });

  it('un 429 muestra el reintento con la espera del servidor; un 500 muestra el ID de solicitud, no el texto crudo', async () => {
    server.use(http.get('*/api/v1/cp/tenants', () => HttpResponse.json({ code: 'rate_limited', message: 'x', requestId: 'req_t_429' }, { status: 429, headers: { 'Retry-After': '30' } })));
    await openAt('super@salepilot.test', '/negocios');
    expect(await screen.findByText(/Intenta de nuevo en 30 s/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('un error del servidor no muestra el mensaje crudo y deja reintentar', async () => {
    server.use(http.get('*/api/v1/cp/tenants', () => HttpResponse.json({ code: 'internal_error', message: 'Detalle interno.', requestId: 'req_t_500' }, { status: 500 })));
    await openAt('super@salepilot.test', '/negocios');
    expect(await screen.findByText('No pudimos cargar los negocios')).toBeInTheDocument();
    expect(screen.getByText(/ID de solicitud: req_t_500/)).toBeInTheDocument();
    expect(screen.queryByText(/Detalle interno/)).not.toBeInTheDocument();
  });

  it('un 403 del servidor muestra «Sin permiso»', async () => {
    setScenarios('forbidden');
    await openAt('super@salepilot.test', '/negocios');
    expect(await screen.findByText('Sin permiso para ver los negocios')).toBeInTheDocument();
  });

  it('un rol sin tenant:read ve «Sin permiso» y no lanza peticiones', async () => {
    await openAt('design@salepilot.test', '/negocios');
    expect(await screen.findByRole('heading', { level: 1, name: 'Sin permiso' })).toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  it('una cuenta limitada a 3 negocios ve solo esos', async () => {
    setScenarios('scoped');
    await openAt('super@salepilot.test', '/negocios');
    expect(await screen.findByText('Mostrando 3 de 3')).toBeInTheDocument();
  });
});

describe('ficha de un negocio (/negocios/:tenantId)', () => {
  const FIRST = allTenants()[0];

  it('muestra los datos, el título propio y el foco en el h1; sin pedidos de más', async () => {
    await openAt('super@salepilot.test', `/negocios/${FIRST?.id}`);
    const heading = await screen.findByRole('heading', { level: 1, name: FIRST?.name });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    expect(document.title).toBe(`${FIRST?.name} · Negocios · SalePilot Control Plane`);
    expect(requests.filter((entry) => entry.path === `/cp/tenants/${FIRST?.id}`)).toHaveLength(1);
    expect(screen.getByText(FIRST?.ownerContactMasked ?? '')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Volver' })).toBeInTheDocument();
  });

  it('un negocio inexistente es «no encontrado», distinto de un error de red', async () => {
    await openAt('super@salepilot.test', '/negocios/ten_inexistente');
    expect(await screen.findByText('Negocio no encontrado')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Volver a Negocios' })).toBeInTheDocument();
  });

  it('un rol con tenant:read sin tenant:suspend ve la ficha sin acciones de estado', async () => {
    await openAt('ops@salepilot.test', `/negocios/${FIRST?.id}`);
    await screen.findByRole('heading', { level: 1, name: FIRST?.name });
    expect(screen.queryByRole('button', { name: 'Suspender' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reactivar' })).not.toBeInTheDocument();
  });

  it('suspender: motivo obligatorio, un solo envío aunque haya doble clic, estado actualizado y aviso', async () => {
    await openAt('super@salepilot.test', `/negocios/${FIRST?.id}`);
    await screen.findByRole('heading', { level: 1, name: FIRST?.name });
    const opener = screen.getByRole('button', { name: 'Suspender' });
    await click(opener);
    const dialog = await screen.findByRole('dialog', { name: 'Suspender negocio' });
    const confirm = within(dialog).getByRole('button', { name: 'Suspender negocio' });
    expect(confirm).toBeDisabled();
    await type(within(dialog).getByLabelText(/^Motivo/), 'corto');
    expect(await within(dialog).findByText('Escribe al menos 10 caracteres.')).toBeInTheDocument();
    expect(confirm).toBeDisabled();
    await type(within(dialog).getByLabelText(/^Motivo/), REASON);
    await waitFor(() => expect(confirm).toBeEnabled());
    await act(async () => {
      fireEvent.click(confirm);
      fireEvent.click(confirm);
    });
    expect(await screen.findByText(/Negocio suspendido\./)).toBeInTheDocument();
    expect(posts()).toHaveLength(1);
    expect(posts()[0]?.path).toBe(`/cp/tenants/${FIRST?.id}/suspend`);
    expect(screen.getByText('Último cambio de estado')).toBeInTheDocument();
    expect(screen.getByText(REASON)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reactivar' })).toBeInTheDocument();
    // El botón «Suspender» ya no existe: el foco pasa al título y no se pierde en el body.
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: FIRST?.name })));
  });

  it('la ficha enlaza al panel con el id opaco del negocio, sin pegarlo a mano', async () => {
    await openAt('super@salepilot.test', `/negocios/${FIRST?.id}`);
    await screen.findByRole('heading', { level: 1, name: FIRST?.name });
    const link = await screen.findByRole('link', { name: 'Ver métricas de este negocio' });
    expect(link.getAttribute('href')).toBe(`/panel?tenantId=${encodeURIComponent(FIRST?.id ?? '')}`);
  });

  it('suspender es destructivo: Escape no cierra el diálogo; reactivar sí se puede descartar', async () => {
    await openAt('super@salepilot.test', `/negocios/${FIRST?.id}`);
    await screen.findByRole('heading', { level: 1, name: FIRST?.name });
    await click(screen.getByRole('button', { name: 'Suspender' }));
    const dialog = await screen.findByRole('dialog', { name: 'Suspender negocio' });
    await act(async () => {
      fireEvent(dialog, new Event('cancel', { cancelable: true }));
    });
    expect(screen.getByRole('dialog', { name: 'Suspender negocio' })).toBeInTheDocument();
    await click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('un 409 muestra su mensaje propio, conserva el motivo y recargar cierra el diálogo si el estado ya era ese', async () => {
    setScenarios('conflict');
    await openAt('super@salepilot.test', `/negocios/${FIRST?.id}`);
    await screen.findByRole('heading', { level: 1, name: FIRST?.name });
    await click(screen.getByRole('button', { name: 'Suspender' }));
    const dialog = await screen.findByRole('dialog', { name: 'Suspender negocio' });
    await type(within(dialog).getByLabelText(/^Motivo/), REASON);
    await click(within(dialog).getByRole('button', { name: 'Suspender negocio' }));
    expect(await within(dialog).findByText('El estado cambió')).toBeInTheDocument();
    expect((within(dialog).getByLabelText(/^Motivo/) as HTMLTextAreaElement).value).toBe(REASON);
    await click(within(dialog).getByRole('button', { name: 'Recargar ficha' }));
    expect(await screen.findByText('El negocio ya estaba suspendido.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('un 403 al suspender se trata como «Sin permiso» y el estado no cambia', async () => {
    server.use(http.post('*/api/v1/cp/tenants/:id/suspend', () => HttpResponse.json({ code: 'forbidden', message: 'x', requestId: 'req_t_403' }, { status: 403 })));
    await openAt('super@salepilot.test', `/negocios/${FIRST?.id}`);
    await screen.findByRole('heading', { level: 1, name: FIRST?.name });
    await click(screen.getByRole('button', { name: 'Suspender' }));
    const dialog = await screen.findByRole('dialog', { name: 'Suspender negocio' });
    await type(within(dialog).getByLabelText(/^Motivo/), REASON);
    await click(within(dialog).getByRole('button', { name: 'Suspender negocio' }));
    expect(await within(dialog).findByText('Tu cuenta no tiene permiso para esta acción.')).toBeInTheDocument();
    expect(within(dialog).getByText(/ID de solicitud: req_t_403/)).toBeInTheDocument();
    expect(screen.queryByText(/Negocio suspendido\./)).not.toBeInTheDocument();
  });

  it('volver desde la ficha conserva la búsqueda del listado y refleja el estado nuevo', async () => {
    await openAt('super@salepilot.test', '/negocios?q=alfa');
    const link = await screen.findByRole('link', { name: 'Alfa Moda' });
    await click(link);
    await screen.findByRole('heading', { level: 1, name: 'Alfa Moda' });
    await click(screen.getByRole('button', { name: 'Suspender' }));
    const dialog = await screen.findByRole('dialog', { name: 'Suspender negocio' });
    await type(within(dialog).getByLabelText(/^Motivo/), REASON);
    await click(within(dialog).getByRole('button', { name: 'Suspender negocio' }));
    await screen.findByText(/Negocio suspendido\./);
    await click(screen.getByRole('button', { name: 'Volver' }));
    await screen.findByText('Mostrando 1 de 1');
    expect(screen.getByTestId('location').textContent).toBe('/negocios?q=alfa');
    expect(within(await screen.findByRole('article')).getByText('Suspendido')).toBeInTheDocument();
  });
});
