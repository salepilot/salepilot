// @vitest-environment jsdom

import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { server } from '@/mocks/server';
import { apiClient, apiEvents, ApiError } from '@/shared/api';
import { ACCOUNT_NOT_OPERATIONAL_CODE, STORE_SUSPENDED_CODE } from '@/shared/api/client';
import { AccountNotOperationalPage } from '@/app/pages/AccountNotOperationalPage';
import { ACCOUNT_SUPPORT_EMAIL } from '@/app/pages/accountNotOperational.constants';
import { StoreUnavailable } from '@/features/storefront/components/StoreUnavailable';
import { readSuspendedSeller } from '@/features/storefront/lib/suspendedSeller';
import { StoreUnavailableState } from '@/shared/ui/commerce/organisms/StoreUnavailableState';

/**
 * Efecto de la suspensión de un negocio por la plataforma (Control Plane, fase 5): el panel muestra su pantalla de
 * «cuenta no operativa» con el canal de soporte y la tienda pública, «temporalmente no disponible» con el canal de
 * atención del vendedor y sin compra, carrito ni checkout.
 */
const SELLER = { name: 'Tienda de Ejemplo', supportEmail: 'atencion@ejemplo.co', phone: '+573001112233' } as const;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('apiClient ante la suspensión', () => {
  it('el 403 account_not_operational emite su evento propio y no el de «sin permiso»', async () => {
    server.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json({ code: ACCOUNT_NOT_OPERATIONAL_CODE, message: 'x', requestId: 'req_suspended' }, { status: 403 }),
      ),
    );
    const notOperational = vi.fn();
    const forbidden = vi.fn();
    const offNotOperational = apiEvents.on('account_not_operational', notOperational);
    const offForbidden = apiEvents.on('forbidden', forbidden);
    try {
      await expect(apiClient.GET('/auth/me')).rejects.toBeInstanceOf(ApiError);
    } finally {
      offNotOperational();
      offForbidden();
    }
    expect(notOperational).toHaveBeenCalledTimes(1);
    expect(notOperational).toHaveBeenCalledWith({ requestId: 'req_suspended' });
    expect(forbidden).not.toHaveBeenCalled();
  });

  it('un 403 corriente sigue emitiendo «sin permiso» (sin cambio de comportamiento)', async () => {
    server.use(http.get('*/api/v1/auth/me', () => HttpResponse.json({ code: 'forbidden', message: 'x', requestId: 'req_403' }, { status: 403 })));
    const notOperational = vi.fn();
    const forbidden = vi.fn();
    const offNotOperational = apiEvents.on('account_not_operational', notOperational);
    const offForbidden = apiEvents.on('forbidden', forbidden);
    try {
      await expect(apiClient.GET('/auth/me')).rejects.toBeInstanceOf(ApiError);
    } finally {
      offNotOperational();
      offForbidden();
    }
    expect(forbidden).toHaveBeenCalledTimes(1);
    expect(notOperational).not.toHaveBeenCalled();
  });

  it('el 503 store_suspended es un estado de la tienda: no emite mantenimiento ni error de servidor', async () => {
    server.use(
      http.get('*/api/v1/store/config', () =>
        HttpResponse.json({ code: STORE_SUSPENDED_CODE, message: 'x', details: { seller: SELLER }, requestId: 'req_store' }, { status: 503 }),
      ),
    );
    const maintenance = vi.fn();
    const serverError = vi.fn();
    const offMaintenance = apiEvents.on('maintenance', maintenance);
    const offServerError = apiEvents.on('server_error', serverError);
    let failure: unknown;
    try {
      await apiClient.GET('/store/config');
    } catch (error) {
      failure = error;
    } finally {
      offMaintenance();
      offServerError();
    }
    expect(failure).toBeInstanceOf(ApiError);
    expect(failure instanceof ApiError && failure.code).toBe(STORE_SUSPENDED_CODE);
    expect(maintenance).not.toHaveBeenCalled();
    expect(serverError).not.toHaveBeenCalled();
  });

  const maintenanceEventsFor = async (response: () => Response) => {
    server.use(http.get('*/api/v1/store/config', response));
    const maintenance = vi.fn();
    const off = apiEvents.on('maintenance', maintenance);
    try {
      await expect(apiClient.GET('/store/config')).rejects.toBeInstanceOf(ApiError);
    } finally {
      off();
    }
    return maintenance.mock.calls.length;
  };

  it.each([
    ['de mantenimiento', () => HttpResponse.json({ code: 'maintenance', message: 'x', requestId: 'req_503' }, { status: 503 })],
    ['de un proxy, sin error de la API', () => new HttpResponse('Service Unavailable', { status: 503 })],
  ])('un 503 %s sigue siendo mantenimiento', async (_case, response) => {
    expect(await maintenanceEventsFor(response)).toBe(1);
  });

  it('el 503 de una función (`service_unavailable`) no tapa la aplicación', async () => {
    const response = () => HttpResponse.json({ code: 'service_unavailable', message: 'x', requestId: 'req_503' }, { status: 503 });
    expect(await maintenanceEventsFor(response)).toBe(0);
  });
});

describe('pantalla del panel: cuenta no operativa', () => {
  it('explica el estado, da el canal de soporte, no muestra el motivo y deja reintentar', () => {
    const onRetry = vi.fn();
    render(<AccountNotOperationalPage requestId="req_abc" onRetry={onRetry} />);
    const heading = screen.getByRole('heading', { level: 1, name: 'Tu cuenta no está operativa por ahora' });
    expect(document.activeElement).toBe(heading);
    expect(document.title).toBe('Tu cuenta no está operativa por ahora');
    expect(screen.getByRole('link', { name: ACCOUNT_SUPPORT_EMAIL })).toHaveAttribute('href', `mailto:${ACCOUNT_SUPPORT_EMAIL}`);
    expect(screen.getByRole('button', { name: 'Escribir a soporte' })).toBeInTheDocument();
    expect(screen.getByText(/Referencia: req_abc/)).toBeInTheDocument();
    expect(screen.getByText(/Tus datos se conservan/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('tienda suspendida: «temporalmente no disponible»', () => {
  it('lee el canal del vendedor con Zod y descarta lo que no cumple el contrato', () => {
    expect(readSuspendedSeller({ seller: SELLER })).toEqual(SELLER);
    expect(readSuspendedSeller(undefined)).toBeNull();
    expect(readSuspendedSeller({ seller: { name: 5 } })).toBeNull();
    expect(readSuspendedSeller({ seller: { ...SELLER, phone: 'x'.repeat(41) } })).toBeNull();
  });

  it('con el canal del vendedor muestra su correo y teléfono, sin compra, carrito ni checkout', () => {
    render(
      <MemoryRouter>
        <StoreUnavailable seller={SELLER} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Esta tienda está temporalmente no disponible' })).toBeInTheDocument();
    expect(screen.getByText(/derechos como consumidor siguen vigentes/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: new RegExp(SELLER.supportEmail) })).toHaveAttribute('href', `mailto:${SELLER.supportEmail}`);
    expect(screen.getByRole('link', { name: new RegExp(SELLER.phone.replace('+', '\\+')) })).toHaveAttribute('href', `tel:${SELLER.phone}`);
    expect(screen.queryByRole('button', { name: /carrito|comprar|pagar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /carrito|checkout/i })).not.toBeInTheDocument();
  });

  it('sin el canal sigue siendo el estado de tienda no disponible de siempre', () => {
    render(<StoreUnavailableState variant="inline" headingLevel="h2" />);
    expect(screen.getByRole('heading', { level: 2, name: 'Esta tienda no está disponible' })).toBeInTheDocument();
    expect(screen.queryByText(/temporalmente/)).not.toBeInTheDocument();
  });
});
