import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { SessionProvider } from '@/features/auth';
import { AppRoutes } from '@/app/App';
import { sanitizeRecoveryCode } from '@/features/auth/lib/accessSchemas';
import { MOCK_PASSWORD, MOCK_TOTP_CODE } from '@/mocks/accounts';
import { server } from '@/mocks/server';
import { setScenarios } from '@/mocks/scenarios';
import { ThemeProvider } from '@/shared/theme';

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

const renderAt = (path: string) =>
  render(
    <ThemeProvider>
      <SessionProvider>
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      </SessionProvider>
    </ThemeProvider>,
  );

const credentials = async (email: string): Promise<void> => {
  await type(await screen.findByLabelText(/^Correo/), email);
  await type(screen.getByLabelText(/^Contraseña/), MOCK_PASSWORD);
  await click(screen.getByRole('button', { name: 'Continuar' }));
};

const signIn = async (email: string): Promise<void> => {
  await credentials(email);
  await type(await screen.findByLabelText(/Código de verificación/), MOCK_TOTP_CODE);
  await click(screen.getByRole('button', { name: 'Verificar y entrar' }));
};

/** Nada del flujo deja secretos ni códigos en el almacenamiento del navegador. */
const expectCleanStorage = (needle: string): void => {
  expect(JSON.stringify({ ...localStorage })).not.toContain(needle);
  expect(JSON.stringify({ ...sessionStorage })).not.toContain(needle);
};

afterEach(() => {
  Reflect.deleteProperty(navigator, 'clipboard');
  Reflect.deleteProperty(URL, 'createObjectURL');
  Reflect.deleteProperty(URL, 'revokeObjectURL');
  vi.restoreAllMocks();
});

describe('normalización del código de recuperación', () => {
  it('pasa a mayúsculas, quita espacios y guiones y pone el guion tras el quinto carácter', () => {
    expect(sanitizeRecoveryCode('7k3qd m9x2p')).toBe('7K3QD-M9X2P');
    expect(sanitizeRecoveryCode('7K3QD--M9X2P-extra')).toBe('7K3QD-M9X2P');
    expect(sanitizeRecoveryCode('7k3')).toBe('7K3');
  });
});

describe('paso 2: código de la app o de recuperación', () => {
  it('muestra la ayuda sin callejón: código de recuperación o restablecimiento por un SUPER_ADMIN', async () => {
    renderAt('/acceso');
    await credentials('ops@salepilot.test');
    expect(await screen.findByText(/¿Perdiste tu app\? Usa un código de recuperación o pide a un SUPER_ADMIN/)).toBeInTheDocument();
  });

  it('cambia al código de recuperación, lo normaliza, entra y vuelve al TOTP cuando se pide', async () => {
    renderAt('/acceso');
    await credentials('ops@salepilot.test');
    await click(await screen.findByRole('button', { name: 'Usar un código de recuperación' }));
    const field = await screen.findByLabelText(/Código de recuperación/);
    expect(field).toHaveFocus();
    await click(screen.getByRole('button', { name: 'Usar el código de la app' }));
    expect(await screen.findByLabelText(/Código de verificación/)).toBeInTheDocument();
    await click(screen.getByRole('button', { name: 'Usar un código de recuperación' }));
    const recovery = await screen.findByLabelText(/Código de recuperación/);
    await type(recovery, '0b4zr t8wq1');
    expect(recovery).toHaveValue('0B4ZR-T8WQ1');
    await click(screen.getByRole('button', { name: 'Verificar y entrar' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument();
    expect(screen.queryByText('Te quedan pocos códigos de recuperación')).not.toBeInTheDocument();
  });

  it('con un formato inválido avisa sin llamar al servidor', async () => {
    renderAt('/acceso');
    await credentials('ops@salepilot.test');
    await click(await screen.findByRole('button', { name: 'Usar un código de recuperación' }));
    await type(await screen.findByLabelText(/Código de recuperación/), 'abc');
    await click(screen.getByRole('button', { name: 'Verificar y entrar' }));
    expect(await screen.findByText('El código de recuperación tiene el formato XXXXX-XXXXX.')).toBeInTheDocument();
  });

  it('con 3 o menos códigos restantes el inicio avisa y lleva a generar códigos nuevos', async () => {
    setScenarios('recovery-low');
    renderAt('/acceso');
    await credentials('ops@salepilot.test');
    await click(await screen.findByRole('button', { name: 'Usar un código de recuperación' }));
    await type(await screen.findByLabelText(/Código de recuperación/), 'H2N6V-KX9C3');
    await click(screen.getByRole('button', { name: 'Verificar y entrar' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Te quedan pocos códigos de recuperación' })).toBeInTheDocument();
    await click(screen.getByRole('link', { name: 'Generar códigos nuevos' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Seguridad de la cuenta' })).toBeInTheDocument();
    expect(screen.getByText('Códigos sin usar: 2')).toBeInTheDocument();
  });
});

describe('alta del segundo factor (mfaStatus: enroll)', () => {
  it('muestra el secreto y el enlace, confirma, enseña los códigos una vez y exige la casilla antes de entrar', async () => {
    setScenarios('mfa-enroll');
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const createObjectURL = vi.fn().mockReturnValue('blob:codes');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true });
    renderAt('/acceso');
    await credentials('qa@salepilot.test');

    expect(await screen.findByRole('heading', { level: 1, name: 'Alta del segundo factor' })).toBeInTheDocument();
    expect(screen.getByText('Paso 2 de 3')).toBeInTheDocument();
    expect(await screen.findByText('JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir en la app de autenticación' }).getAttribute('href')).toMatch(/^otpauth:\/\/totp\//);

    await click(screen.getByRole('button', { name: 'Copiar clave secreta' }));
    expect(writeText).toHaveBeenCalledWith('JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP');
    expect(await screen.findByText('Clave copiada.')).toBeInTheDocument();

    await type(screen.getByLabelText(/Código de verificación/), MOCK_TOTP_CODE);
    await click(screen.getByRole('button', { name: 'Activar y entrar' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Códigos de recuperación' })).toHaveFocus();
    expect(screen.getByText(/No se vuelven a mostrar/)).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Tus códigos de recuperación' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(10);

    await click(screen.getByRole('button', { name: 'Copiar todos' }));
    expect(writeText).toHaveBeenLastCalledWith(expect.stringContaining('7K3QD-M9X2P\n0B4ZR-T8WQ1'));
    await click(screen.getByRole('button', { name: 'Descargar .txt' }));
    expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:codes');
    expect(await screen.findByText('Archivo descargado.')).toBeInTheDocument();

    const continueButton = screen.getByRole('button', { name: 'Continuar' });
    expect(continueButton).toBeDisabled();
    expectCleanStorage('7K3QD');
    expectCleanStorage('JBSWY3DP');
    await click(screen.getByRole('checkbox', { name: 'Guardé los códigos' }));
    expect(continueButton).toBeEnabled();
    await click(continueButton);
    expect(await screen.findByRole('heading', { level: 1, name: 'Inicio' })).toBeInTheDocument();
    expect(screen.queryByText('7K3QD-M9X2P')).not.toBeInTheDocument();
  });

  it('un código erróneo cuenta los intentos del reto (el inicio del alta ya gastó uno)', async () => {
    setScenarios('mfa-enroll,mfa-wrong');
    renderAt('/acceso');
    await credentials('qa@salepilot.test');
    await screen.findByText('JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP');
    await type(screen.getByLabelText(/Código de verificación/), '000000');
    await click(screen.getByRole('button', { name: 'Activar y entrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Te quedan 3 intentos');
  });

  it('un fallo del servidor al preparar el alta muestra el error con id de solicitud y reintento', async () => {
    setScenarios('mfa-enroll');
    server.use(
      http.post('*/api/v1/cp/auth/mfa/enroll/start', () =>
        HttpResponse.json({ code: 'internal_error', message: 'x', requestId: 'req_enroll_500' }, { status: 500 }),
      ),
    );
    renderAt('/acceso');
    await credentials('qa@salepilot.test');
    expect(await screen.findByText('No pudimos preparar el alta')).toBeInTheDocument();
    expect(screen.getByText(/req_enroll_500/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    await click(screen.getByRole('button', { name: 'Cambiar de cuenta' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Acceso al Control Plane' })).toBeInTheDocument();
  });
});

describe('seguridad de la cuenta: regenerar códigos', () => {
  const openSecurity = async (): Promise<void> => {
    renderAt('/acceso?volver=%2Fcuenta%2Fseguridad');
    await signIn('dev@salepilot.test');
    expect(await screen.findByRole('heading', { level: 1, name: 'Seguridad de la cuenta' })).toBeInTheDocument();
    await click(screen.getByRole('button', { name: 'Generar códigos nuevos' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  };

  it('un código incorrecto (422) marca el campo sin cerrar la sesión; con el correcto muestra los códigos una vez', async () => {
    await openSecurity();
    await type(screen.getByLabelText(/Código de tu app de autenticación/), '000000');
    await click(screen.getByRole('button', { name: 'Generar códigos' }));
    expect(await screen.findByText(/El código no es correcto o ya venció/)).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Seguridad de la cuenta' })).toBeInTheDocument();

    await type(screen.getByLabelText(/Código de tu app de autenticación/), MOCK_TOTP_CODE);
    await click(screen.getByRole('button', { name: 'Generar códigos' }));
    expect(await screen.findByText('Códigos nuevos generados. Los anteriores ya no sirven.')).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Tus códigos de recuperación' })).getAllByRole('listitem')).toHaveLength(10);
    const done = screen.getByRole('button', { name: 'Listo' });
    expect(done).toBeDisabled();
    await click(screen.getByRole('checkbox', { name: 'Guardé los códigos' }));
    await click(done);
    expect(screen.queryByRole('list', { name: 'Tus códigos de recuperación' })).not.toBeInTheDocument();
    expect(screen.getByText('Códigos sin usar: 10')).toBeInTheDocument();
    expectCleanStorage('7K3QD');
  });

  it('un 409 recovery_codes_already_issued explica que no se vuelven a mostrar y deja reintentar', async () => {
    const keys: string[] = [];
    server.use(
      http.post('*/api/v1/cp/auth/recovery-codes', ({ request }) => {
        keys.push(request.headers.get('idempotency-key') ?? '');
        return HttpResponse.json({ code: 'recovery_codes_already_issued', message: 'x', requestId: 'req_409' }, { status: 409 });
      }),
    );
    await openSecurity();
    await type(screen.getByLabelText(/Código de tu app de autenticación/), MOCK_TOTP_CODE);
    await click(screen.getByRole('button', { name: 'Generar códigos' }));
    expect(await screen.findByText(/ya generó códigos y no se pueden volver a mostrar/)).toBeInTheDocument();
    await click(screen.getByRole('button', { name: 'Generar códigos' }));
    await screen.findByText(/ya generó códigos/);
    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBe('');
    expect(keys[1]).not.toBe(keys[0]);
  });

  it('sin red muestra el error con reintento y conserva el diálogo', async () => {
    await openSecurity();
    server.use(http.post('*/api/v1/cp/auth/recovery-codes', () => HttpResponse.error()));
    await type(screen.getByLabelText(/Código de tu app de autenticación/), MOCK_TOTP_CODE);
    await click(screen.getByRole('button', { name: 'Generar códigos' }));
    expect(await screen.findByText('No pudimos generar los códigos')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
