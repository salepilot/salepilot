import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { SessionProvider } from '@/features/auth';
import { AppRoutes } from '@/app/App';
import { MOCK_PASSWORD, MOCK_TOTP_CODE } from '@/mocks/accounts';
import { server } from '@/mocks/server';
import { setScenarios } from '@/mocks/scenarios';
import { ThemeProvider } from '@/shared/theme';

const REASON = 'Perdió el teléfono; verificado por videollamada.';
const RESET_PATH = '*/api/v1/cp/accounts/:accountId/mfa/reset';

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

const openAccountsAs = async (email: string): Promise<void> => {
  render(
    <ThemeProvider>
      <SessionProvider>
        <MemoryRouter initialEntries={['/acceso?volver=%2Fcuentas']}>
          <AppRoutes />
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

const openResetFor = async (name: string): Promise<HTMLElement> => {
  await click(await screen.findByRole('button', { name: `Restablecer segundo factor de ${name}` }));
  return screen.findByRole('dialog');
};

describe('Cuentas: restablecer el segundo factor', () => {
  it('lista las cuentas con su estado y ofrece la acción en todas menos la propia', async () => {
    await openAccountsAs('super@salepilot.test');
    expect(await screen.findByRole('heading', { level: 1, name: 'Cuentas' })).toBeInTheDocument();
    expect(await screen.findByText('Mostrando 6')).toBeInTheDocument();
    expect(screen.getByText('super@salepilot.test')).toBeInTheDocument();
    expect(screen.getByText('Tú')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Restablecer segundo factor de Cuenta super' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Restablecer segundo factor de / })).toHaveLength(5);
  });

  it('marca las cuentas con pocos códigos de recuperación (texto e icono, no solo color)', async () => {
    setScenarios('recovery-low');
    await openAccountsAs('super@salepilot.test');
    expect(await screen.findByText('Quedan pocos')).toBeInTheDocument();
  });

  it('el diálogo es destructivo: motivo de 10 a 500, Idempotency-Key y la fila pasa a «Alta de MFA abierta»', async () => {
    const keys: string[] = [];
    const onStart = ({ request }: { request: Request }): void => {
      if (request.url.includes('/mfa/reset')) keys.push(request.headers.get('idempotency-key') ?? '');
    };
    server.events.on('request:start', onStart);
    try {
      await openAccountsAs('super@salepilot.test');
      const dialog = await openResetFor('Cuenta ops');
      expect(within(dialog).getByText(/ops@salepilot\.test/)).toBeInTheDocument();
      const confirm = within(dialog).getByRole('button', { name: 'Restablecer segundo factor' });
      expect(confirm).toBeDisabled();
      await type(within(dialog).getByLabelText(/Motivo/), 'corto');
      expect(confirm).toBeDisabled();
      await act(async () => {
        fireEvent.keyDown(dialog, { key: 'Escape' });
      });
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      await type(within(dialog).getByLabelText(/Motivo/), REASON);
      expect(confirm).toBeEnabled();
      await click(confirm);
      expect(await screen.findByText(/Segundo factor de «Cuenta ops» restablecido/)).toBeInTheDocument();
      expect(screen.getByText('Alta de MFA abierta')).toBeInTheDocument();
      expect(keys).toHaveLength(1);
      expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/);
    } finally {
      server.events.removeListener('request:start', onStart);
    }
  });

  it('409 last_super_admin bloquea el envío y lo explica', async () => {
    await openAccountsAs('super@salepilot.test');
    setScenarios('conflict');
    const dialog = await openResetFor('Cuenta ops');
    await type(within(dialog).getByLabelText(/Motivo/), REASON);
    await click(within(dialog).getByRole('button', { name: 'Restablecer segundo factor' }));
    expect(await within(dialog).findByText(/sin ningún superadministrador activo con segundo factor/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Restablecer segundo factor' })).toBeDisabled();
    await click(within(dialog).getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('404 explica que la cuenta ya no existe y al cerrar recarga la lista', async () => {
    let lists = 0;
    const onStart = ({ request }: { request: Request }): void => {
      if (request.method === 'GET' && new URL(request.url).pathname.endsWith('/cp/accounts')) lists += 1;
    };
    server.events.on('request:start', onStart);
    try {
      await openAccountsAs('super@salepilot.test');
      server.use(http.post(RESET_PATH, () => HttpResponse.json({ code: 'not_found', message: 'x', requestId: 'req_404' }, { status: 404 })));
      const dialog = await openResetFor('Cuenta qa');
      await type(within(dialog).getByLabelText(/Motivo/), REASON);
      await click(within(dialog).getByRole('button', { name: 'Restablecer segundo factor' }));
      expect(await within(dialog).findByText(/Esa cuenta ya no existe/)).toBeInTheDocument();
      const before = lists;
      await click(within(dialog).getByRole('button', { name: 'Cerrar' }));
      await screen.findByText('Mostrando 6');
      expect(lists).toBe(before + 1);
    } finally {
      server.events.removeListener('request:start', onStart);
    }
  });

  it('403 del servidor (p. ej. la propia cuenta) se explica sin reintento', async () => {
    await openAccountsAs('super@salepilot.test');
    server.use(http.post(RESET_PATH, () => HttpResponse.json({ code: 'forbidden', message: 'x', requestId: 'req_403' }, { status: 403 })));
    const dialog = await openResetFor('Cuenta dev');
    await type(within(dialog).getByLabelText(/Motivo/), REASON);
    await click(within(dialog).getByRole('button', { name: 'Restablecer segundo factor' }));
    expect(await within(dialog).findByText(/no tiene permiso para restablecer/)).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
  });

  it('sin red muestra el error con reintento y conserva el motivo', async () => {
    await openAccountsAs('super@salepilot.test');
    server.use(http.post(RESET_PATH, () => HttpResponse.error()));
    const dialog = await openResetFor('Cuenta design');
    await type(within(dialog).getByLabelText(/Motivo/), REASON);
    await click(within(dialog).getByRole('button', { name: 'Restablecer segundo factor' }));
    expect(await within(dialog).findByText('No pudimos restablecer el segundo factor')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Motivo/)).toHaveValue(REASON);
  });

  it('un rol sin cprole:manage no ve Cuentas ni la acción (Sin permiso por URL directa)', async () => {
    await openAccountsAs('ops@salepilot.test');
    expect(await screen.findByRole('heading', { level: 1, name: 'Sin permiso' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Restablecer segundo factor de / })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Cuentas' })).not.toBeInTheDocument();
  });
});
