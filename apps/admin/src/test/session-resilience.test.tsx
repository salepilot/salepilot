import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '@/app/App';
import { SessionProvider } from '@/features/auth';
import { MfaStep } from '@/features/auth/components/MfaStep';
import {
  ACTIVITY_BROADCAST_MS,
  INACTIVITY_LIMIT_SECONDS,
  INACTIVITY_WARNING_SECONDS,
} from '@/features/auth/session/session.constants';
import { createSessionStore } from '@/features/auth/session/sessionStore';
import { MOCK_ACCOUNTS, MOCK_PASSWORD, MOCK_TOTP_CODE } from '@/mocks/accounts';
import { server } from '@/mocks/server';
import { allTenants } from '@/mocks/tenantsDb';
import { ThemeProvider } from '@/shared/theme';

type SignalListener = (signal: 'refreshed' | 'signed-out' | 'activity') => void;
const bus = vi.hoisted(() => ({ listener: null as SignalListener | null, announced: [] as string[], hang: false }));

/** Las señales entre pestañas se sustituyen por un bus en memoria: aquí se prueba qué hace la sesión al recibirlas. */
vi.mock('@/shared/api', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/shared/api')>();
  return {
    ...original,
    announce: (signal: string) => {
      bus.announced.push(signal);
    },
    refreshSession: (...args: Parameters<typeof original.refreshSession>) =>
      bus.hang ? new Promise<never>(() => undefined) : original.refreshSession(...args),
    listenSignals: (listener: SignalListener) => {
      bus.listener = listener;
      return () => {
        bus.listener = null;
      };
    },
  };
});

const account = MOCK_ACCOUNTS[0];

describe('cierre por inactividad con varias pestañas', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    bus.announced.length = 0;
    bus.hang = true;
  });
  afterEach(() => {
    bus.hang = false;
    vi.useRealTimers();
  });

  const open = () => {
    if (!account) throw new Error('sin cuenta de prueba');
    const store = createSessionStore();
    const stop = store.start();
    store.establish(account, 3600);
    return { store, stop };
  };
  const seconds = (value: number) => act(async () => vi.advanceTimersByTimeAsync(value * 1000));

  it('avisa en los últimos 2 minutos y cierra al llegar a cero, sin guardar nada en el almacenamiento', async () => {
    const { store, stop } = open();
    await seconds(INACTIVITY_LIMIT_SECONDS - INACTIVITY_WARNING_SECONDS + 1);
    expect(store.getSnapshot().inactivityRemaining).not.toBeNull();
    await seconds(INACTIVITY_WARNING_SECONDS + 2);
    expect(store.getSnapshot().status).toBe('anonymous');
    expect(store.getSnapshot().notice).toBe('inactivity');
    expect(Object.keys(localStorage)).toHaveLength(0);
    expect(Object.keys(sessionStorage)).toHaveLength(0);
    stop();
  });

  it('la actividad en OTRA pestaña mantiene viva esta (señal sin datos) y retira el aviso', async () => {
    const { store, stop } = open();
    await seconds(INACTIVITY_LIMIT_SECONDS - INACTIVITY_WARNING_SECONDS + 1);
    expect(store.getSnapshot().inactivityRemaining).not.toBeNull();
    act(() => bus.listener?.('activity'));
    expect(store.getSnapshot().inactivityRemaining).toBeNull();
    await seconds(INACTIVITY_LIMIT_SECONDS - INACTIVITY_WARNING_SECONDS - 5);
    expect(store.getSnapshot().status).toBe('authenticated');
    stop();
  });

  it('la actividad propia se anuncia a las otras pestañas como máximo una vez cada pocos segundos', async () => {
    const { store, stop } = open();
    store.keepAlive();
    store.keepAlive();
    expect(bus.announced.filter((signal) => signal === 'activity')).toHaveLength(1);
    await seconds(ACTIVITY_BROADCAST_MS / 1000 + 1);
    store.keepAlive();
    expect(bus.announced.filter((signal) => signal === 'activity')).toHaveLength(2);
    stop();
  });

  it('cerrar sesión en una pestaña sigue cerrando las demás', () => {
    const { store, stop } = open();
    act(() => bus.listener?.('signed-out'));
    expect(store.getSnapshot().status).toBe('anonymous');
    stop();
  });
});

describe('caducidad del reto del segundo factor', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const renderStep = (expiresAt: number, onRestart: () => void) =>
    render(
      <ThemeProvider>
        <SessionProvider>
          <MfaStep challenge={{ mfaToken: 'reto', email: 'ops@salepilot.test', expiresAt, mfaStatus: 'verify' }} onRestart={onRestart} />
        </SessionProvider>
      </ThemeProvider>,
    );

  it('a los 5 minutos vuelve al paso 1 avisando que venció, y no antes', () => {
    vi.useFakeTimers();
    const onRestart = vi.fn();
    renderStep(Date.now() + 5 * 60_000, onRestart);
    act(() => vi.advanceTimersByTime(5 * 60_000 - 1000));
    expect(onRestart).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1500));
    expect(onRestart).toHaveBeenCalledWith('expired');
  });

  it('ofrece salida si se perdió la app: código de recuperación o restablecimiento por un SUPER_ADMIN (R10-CP-02)', () => {
    renderStep(Date.now() + 60_000, vi.fn());
    expect(screen.getByText(/Usa un código de recuperación o pide a un SUPER_ADMIN/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Usar un código de recuperación' })).toBeInTheDocument();
  });
});

describe('sin conexión en listado, ficha y panel', () => {
  const online = Object.getOwnPropertyDescriptor(Navigator.prototype, 'onLine');
  afterEach(() => {
    if (online) Object.defineProperty(Navigator.prototype, 'onLine', online);
  });

  const type = async (element: HTMLElement, value: string) => {
    await act(async () => {
      fireEvent.change(element, { target: { value } });
    });
  };
  const click = async (element: HTMLElement) => {
    await act(async () => {
      fireEvent.click(element);
    });
  };

  const openOffline = async (path: string) => {
    server.use(
      http.get('*/cp/tenants', () => HttpResponse.error()),
      http.get('*/cp/tenants/:id', () => HttpResponse.error()),
      http.get('*/cp/metrics/overview', () => HttpResponse.error()),
    );
    Object.defineProperty(Navigator.prototype, 'onLine', { configurable: true, get: () => false });
    render(
      <ThemeProvider>
        <SessionProvider>
          <MemoryRouter initialEntries={[`/acceso?volver=${encodeURIComponent(path)}`]}>
            <AppRoutes />
          </MemoryRouter>
        </SessionProvider>
      </ThemeProvider>,
    );
    await type(await screen.findByLabelText(/^Correo/), 'super@salepilot.test');
    await type(screen.getByLabelText(/^Contraseña/), MOCK_PASSWORD);
    await click(screen.getByRole('button', { name: 'Continuar' }));
    await type(await screen.findByLabelText(/Código de verificación/), MOCK_TOTP_CODE);
    await click(screen.getByRole('button', { name: 'Verificar y entrar' }));
  };

  it.each([
    ['el listado', '/negocios'],
    ['la ficha', `/negocios/${allTenants()[0]?.id ?? ''}`],
    ['el panel', '/panel'],
  ])('%s muestra «sin conexión» con reintento, sin expulsar a la persona', async (_name, path) => {
    await openOffline(path);
    expect(await screen.findByText(/no hay conexión a internet/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Acceso al Control Plane' })).not.toBeInTheDocument());
  });
});
