import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { SessionProvider } from '@/features/auth';
import { AppRoutes } from '@/app/App';
import { addDays, presetRange, rangeProblem } from '@/features/dashboard/lib/dateRange';
import { hasDashboardParams, parseDashboardParams, presetOf, toSearchParams } from '@/features/dashboard/lib/dashboardParams';
import { buildOverview } from '@/mocks/metricsHandlers';
import { MOCK_PASSWORD, MOCK_TOTP_CODE } from '@/mocks/accounts';
import { server } from '@/mocks/server';
import { setScenarios } from '@/mocks/scenarios';
import { todayBogota } from '@/shared/lib';
import { ThemeProvider } from '@/shared/theme';

const TODAY = '2026-11-18';
const METRICS_PATH = '/cp/metrics/overview';

describe('rango y parámetros de la URL', () => {
  it('sin parámetros usa los últimos 30 días que terminan hoy', () => {
    const params = parseDashboardParams(new URLSearchParams(), TODAY);
    expect(params).toEqual({ from: '2026-10-20', to: TODAY, status: null, tenantId: null, view: 'chart' });
  });

  it('corrige a su valor por defecto todo parámetro inválido, sin lanzar', () => {
    const bad = [
      'from=2026-11-18&to=2026-11-01', // al revés
      'from=2026-11-01&to=2026-11-30', // futuro
      'from=2025-01-01&to=2026-11-18', // más de 366 días
      'from=basura&to=2026-11-18',
      'from=2026-02-30&to=2026-03-01',
    ];
    for (const query of bad) {
      const params = parseDashboardParams(new URLSearchParams(`${query}&status=otro&view=3d`), TODAY);
      expect(params).toMatchObject({ from: '2026-10-20', to: TODAY, status: null, view: 'chart' });
    }
  });

  it('lee un enlace válido y lo reproduce idéntico', () => {
    const input = new URLSearchParams('from=2026-11-01&to=2026-11-10&status=trial&tenantId=ten_1&view=table');
    const params = parseDashboardParams(input, TODAY);
    expect(params).toEqual({ from: '2026-11-01', to: '2026-11-10', status: 'trial', tenantId: 'ten_1', view: 'table' });
    expect(toSearchParams(params, TODAY).toString()).toBe(input.toString());
  });

  it('omite los valores por defecto y conserva parámetros ajenos como mock', () => {
    const base = new URLSearchParams('mock=slow&status=active');
    const defaults = parseDashboardParams(new URLSearchParams(), TODAY);
    expect(toSearchParams(defaults, TODAY, base).toString()).toBe('mock=slow');
    expect(hasDashboardParams(new URLSearchParams('mock=slow'))).toBe(false);
    expect(hasDashboardParams(new URLSearchParams('view=table'))).toBe(true);
  });

  it('detecta presets y reporta el primer problema del rango', () => {
    expect(presetOf(presetRange(7, TODAY).from, TODAY, TODAY)).toBe('d7');
    expect(presetOf(presetRange(90, TODAY).from, TODAY, TODAY)).toBe('d90');
    expect(presetOf('2026-11-01', TODAY, TODAY)).toBe('custom');
    expect(rangeProblem('2026-11-10', '2026-11-01', TODAY)).toBe('order');
    expect(rangeProblem('2026-11-10', addDays(TODAY, 1), TODAY)).toBe('future');
    expect(rangeProblem(addDays(TODAY, -366), TODAY, TODAY)).toBe('tooLong');
    expect(rangeProblem(addDays(TODAY, -365), TODAY, TODAY)).toBeNull();
    expect(rangeProblem('', TODAY, TODAY)).toBe('invalid');
  });
});

describe('datos simulados del dashboard', () => {
  it('son deterministas y coherentes', () => {
    const first = buildOverview('2026-10-01', '2026-10-31', null, null, false);
    expect(buildOverview('2026-10-01', '2026-10-31', null, null, false)).toEqual(first);
    expect(first.series).toHaveLength(31);
    expect(first.kpis.usage.messages).toBe(first.series.reduce((sum, point) => sum + point.messages, 0));
    expect(first.kpis.newSignups).toBe(first.series.reduce((sum, point) => sum + point.signups, 0));
    expect(first.kpis.monthlyActiveUsers).toBeGreaterThanOrEqual(first.kpis.dailyActiveUsers);
    expect(first.kpis.retentionRate).toBeGreaterThanOrEqual(0);
    expect(first.kpis.retentionRate).toBeLessThanOrEqual(1);
    const overlapping = buildOverview('2026-10-15', '2026-10-31', null, null, false);
    expect(overlapping.series).toEqual(first.series.slice(14));
  });

  it('el escenario vacío devuelve ceros reales', () => {
    const empty = buildOverview('2026-10-01', '2026-10-05', null, null, true);
    expect(empty.series.every((point) => point.activeUsers + point.signups + point.messages === 0)).toBe(true);
    expect(empty.kpis).toMatchObject({ dailyActiveUsers: 0, monthlyActiveUsers: 0, newSignups: 0, retentionRate: 0, usage: { messages: 0, orders: 0 } });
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

const requests: string[] = [];
const onStart = ({ request }: { request: Request }): void => {
  if (request.url.includes(METRICS_PATH)) requests.push(new URL(request.url).search);
};
beforeEach(() => {
  server.events.on('request:start', onStart);
});

const openPanel = async (email: string, query = ''): Promise<void> => {
  const back = encodeURIComponent(`/panel${query}`);
  render(
    <ThemeProvider>
      <SessionProvider>
        <MemoryRouter initialEntries={[`/acceso?volver=${back}`]}>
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

afterEach(() => {
  server.events.removeListener('request:start', onStart);
  requests.length = 0;
  setScenarios(null);
});

describe('pantalla Panel (/panel)', () => {
  it('muestra los KPIs y las gráficas con UNA petición y el rango por defecto', async () => {
    await openPanel('ops@salepilot.test');
    expect(await screen.findByRole('heading', { level: 1, name: 'Panel' })).toBeInTheDocument();
    expect(await screen.findByText('Usuarios activos del día')).toBeInTheDocument();
    expect(document.title).toBe('Panel · SalePilot Control Plane');
    const range = presetRange(30, todayBogota());
    expect(requests).toEqual([`?from=${range.from}&to=${range.to}`]);
    expect(screen.getByText('Evolución diaria')).toBeInTheDocument();
    // Resumen para lectores: las gráficas van fuera del árbol accesible.
    expect(screen.getAllByText(/total .*máximo .*mínimo/).length).toBe(3);
  });

  it('cambiar un filtro lanza UNA petición más y lo deja en la URL con replace', async () => {
    await openPanel('ops@salepilot.test');
    await screen.findByText('Usuarios activos del día');
    await type(screen.getByLabelText('Estado del negocio'), 'trial');
    await waitFor(() => expect(requests).toHaveLength(2));
    expect(requests[1]).toContain('status=trial');
    expect(screen.getByTestId('location').textContent).toContain('status=trial');
  });

  it('un rango inválido muestra el error en el campo y no llama al API', async () => {
    await openPanel('ops@salepilot.test');
    await screen.findByText('Usuarios activos del día');
    const before = requests.length;
    await type(screen.getByLabelText('Hasta'), addDays(todayBogota(), -40));
    expect(await screen.findByText('La fecha inicial no puede ser posterior a la final.')).toBeInTheDocument();
    expect(requests).toHaveLength(before);
  });

  it('entra por una URL con parámetros válidos y la vista de tabla coincide con las tarjetas', async () => {
    await openPanel('ops@salepilot.test', '?from=2026-11-01&to=2026-11-07&view=table');
    const table = await screen.findByRole('table');
    expect(requests[0]).toBe('?from=2026-11-01&to=2026-11-07');
    expect(within(table).getAllByRole('row')).toHaveLength(7 + 2); // cabecera + 7 días + total
    const expected = buildOverview('2026-11-01', '2026-11-07', null, null, false);
    const totalRow = within(table).getByText('Total del rango').closest('tr');
    expect(totalRow).not.toBeNull();
    expect(totalRow?.textContent).toContain(new Intl.NumberFormat('es-CO').format(expected.kpis.usage.messages));
    await click(screen.getByRole('button', { name: /Gráficas/ }));
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByTestId('location').textContent).not.toContain('view=');
  });

  it('con parámetros inválidos en la URL se corrige al valor por defecto sin romper', async () => {
    await openPanel('ops@salepilot.test', '?from=2026-11-18&to=2026-01-01&status=zzz&view=3d');
    expect(await screen.findByText('Usuarios activos del día')).toBeInTheDocument();
    const range = presetRange(30, todayBogota());
    expect(requests).toEqual([`?from=${range.from}&to=${range.to}`]);
  });

  it('un rango sin actividad muestra el estado vacío con acción y ceros reales', async () => {
    setScenarios('empty');
    await openPanel('ops@salepilot.test');
    expect(await screen.findByText('No hay actividad en este rango')).toBeInTheDocument();
    const widen = screen.getByRole('button', { name: 'Ampliar el rango' });
    const before = requests.length;
    await click(widen);
    await waitFor(() => expect(requests.length).toBe(before + 1));
    expect(requests[before]).toContain('from=');
  });

  it('un error del servidor muestra el reintento y el ID de solicitud, no el texto crudo', async () => {
    server.use(http.get('*/api/v1/cp/metrics/overview', () => HttpResponse.json({ code: 'internal_error', message: 'Detalle interno del servidor.', requestId: 'req_test_500' }, { status: 500 })));
    await openPanel('ops@salepilot.test');
    expect(await screen.findByText('No pudimos cargar el panel')).toBeInTheDocument();
    expect(screen.getByText(/ID de solicitud: req_test_500/)).toBeInTheDocument();
    expect(screen.queryByText(/Detalle interno/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('un 403 del servidor muestra «Sin permiso» y oculta los controles', async () => {
    setScenarios('forbidden');
    await openPanel('ops@salepilot.test');
    expect(await screen.findByText('Sin permiso para ver el panel')).toBeInTheDocument();
    expect(screen.queryByLabelText('Desde')).not.toBeInTheDocument();
  });

  it('el botón Actualizar vuelve a pedir los datos', async () => {
    await openPanel('ops@salepilot.test');
    await screen.findByText('Usuarios activos del día');
    await click(screen.getByRole('button', { name: 'Actualizar' }));
    await waitFor(() => expect(requests).toHaveLength(2));
    expect(await screen.findByText(/Actualizado a las/)).toBeInTheDocument();
  });

  it('un rol sin metrics:read_aggregate ve «Sin permiso» y no lanza la petición', async () => {
    await openPanel('design@salepilot.test');
    expect(await screen.findByRole('heading', { level: 1, name: 'Sin permiso' })).toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  it('el filtro por negocio solo lo ve quien puede ver negocios', async () => {
    await openPanel('qa@salepilot.test');
    await screen.findByText('Usuarios activos del día');
    expect(screen.queryByLabelText(/Negocio \(ID\)/)).not.toBeInTheDocument();
  });

  it('con tenant:read aparece el filtro por negocio y viaja en la petición', async () => {
    await openPanel('super@salepilot.test');
    await screen.findByText('Usuarios activos del día');
    await type(screen.getByLabelText(/Negocio \(ID\)/), 'ten_1');
    await waitFor(() => expect(requests.some((query) => query.includes('tenantId=ten_1'))).toBe(true), { timeout: 2000 });
  });
});
