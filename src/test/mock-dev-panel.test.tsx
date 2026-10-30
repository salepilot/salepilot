import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { db } from '@/mocks/db';
import { getDevState, resetDevState, updateDevState } from '@/mocks/devState';
import { setMockAuthUser } from '@/mocks/authHandlers';
import { DevPanel } from '@/mocks/panel/DevPanel';
import { persistedScenariosSchema, startScenarioPersistence } from '@/mocks/panel/persistence';
import {
  MAX_REQUEST_LOG_ENTRIES,
  clearRequestLog,
  getRequestLogSnapshot,
  recordRequestEnd,
  recordRequestStart,
  setRequestLogPaused,
} from '@/mocks/panel/requestLog';

const apiRequest = (path: string): Request => new Request(`http://localhost${path}`);

describe('Panel de escenarios del mock', () => {
  beforeEach(() => {
    db.reset();
    resetDevState();
    clearRequestLog();
    setRequestLogPaused(false);
    sessionStorage.clear();
  });
  afterEach(() => sessionStorage.clear());

  it('abre el panel y activa «Sin conexión»', () => {
    render(<DevPanel />);
    const trigger = screen.getByRole('button', { name: /Modo desarrollo/ });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sin conexión' }));
    expect(getDevState().offline).toBe(true);
  });

  it('contrae el disparador al icono de ajustes y lo vuelve a expandir', () => {
    render(<DevPanel />);
    expect(screen.getByRole('button', { name: /Modo desarrollo/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Contraer el botón de desarrollo' }));
    expect(screen.queryByRole('button', { name: /Modo desarrollo/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Expandir el botón de desarrollo' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Expandir el botón de desarrollo' }));
    expect(screen.getByRole('button', { name: /Modo desarrollo/ })).toBeInTheDocument();
  });

  it('muestra el contador en el badge cuando está contraído', () => {
    render(<DevPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Modo desarrollo/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sin conexión' }));
    fireEvent.click(screen.getByRole('button', { name: /Modo desarrollo/ }));

    const expanded = screen.getByRole('button', { name: /Modo desarrollo/ });
    const count = expanded.querySelector('span[aria-hidden="true"]')?.textContent ?? '';
    expect(count).not.toBe('');

    fireEvent.click(screen.getByRole('button', { name: 'Contraer el botón de desarrollo' }));

    const compact = screen.getByRole('button', { name: 'Expandir el botón de desarrollo' });
    expect(compact.querySelector('span[aria-hidden="true"]')).toHaveTextContent(count);
  });

  it('recuerda si el disparador está contraído en esta pestaña', () => {
    const stop = startScenarioPersistence('');
    render(<DevPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Contraer el botón de desarrollo' }));
    stop();

    const stored = persistedScenariosSchema.parse(JSON.parse(sessionStorage.getItem('salepilot.mock.scenarios.v1') ?? '{}'));
    expect(stored.triggerCollapsed).toBe(true);

    resetDevState();
    expect(getDevState().triggerCollapsed).toBe(false);
    const stopAgain = startScenarioPersistence('');
    expect(getDevState().triggerCollapsed).toBe(true);
    stopAgain();
  });

  it('añade y quita un override por endpoint', () => {
    render(<DevPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Modo desarrollo/ }));
    fireEvent.change(screen.getByLabelText(/Ruta/), { target: { value: '/orders' } });
    fireEvent.click(screen.getByRole('button', { name: 'Añadir' }));
    expect(getDevState().overrides).toEqual([{ method: 'GET', path: '/orders', kind: 'empty' }]);
    fireEvent.click(screen.getByRole('button', { name: 'Quitar GET /orders' }));
    expect(getDevState().overrides).toEqual([]);
  });

  it('guarda los escenarios en sessionStorage y los restaura', () => {
    const stop = startScenarioPersistence('');
    render(<DevPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Modo desarrollo/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sin permiso (403 global)' }));
    stop();

    resetDevState();
    expect(getDevState().forbidden).toBe(false);
    const stopAgain = startScenarioPersistence('');
    expect(getDevState().forbidden).toBe(true);
    stopAgain();
  });

  it('descarta un valor guardado inválido y acepta atajos de URL', () => {
    sessionStorage.setItem('salepilot.mock.scenarios.v1', '{"offline":"si"}');
    const stop = startScenarioPersistence('?mock=offline,error500');
    expect(getDevState()).toMatchObject({ offline: true, simulateError500: true, forbidden: false });
    // El valor inválido se reemplaza por el estado válido (con los atajos aplicados), no se conserva.
    expect(sessionStorage.getItem('salepilot.mock.scenarios.v1')).toContain('"offline":true');
    stop();
  });

  it('los atajos de la URL se guardan: otra carga de la pestaña sigue con ellos', () => {
    // En el navegador la tienda arranca sin el override; en pruebas arranca visible.
    updateDevState({ storeVisibleOverride: false });
    const stop = startScenarioPersistence('?mock=storevisible');
    stop();
    updateDevState({ storeVisibleOverride: false });
    expect(getDevState().storeVisibleOverride).toBe(false);
    const stopAgain = startScenarioPersistence('');
    expect(getDevState().storeVisibleOverride).toBe(true);
    stopAgain();
  });

  it('nunca guarda datos de personas ni tokens', () => {
    const stop = startScenarioPersistence('');
    render(<DevPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Modo desarrollo/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sin conexión' }));
    stop();
    const stored = z.record(z.string(), z.unknown()).parse(JSON.parse(sessionStorage.getItem('salepilot.mock.scenarios.v1') ?? '{}'));
    // Solo claves de escenario: ni storeSettings (datos del negocio) ni sesión.
    expect(Object.keys(stored).sort()).toEqual(Object.keys(persistedScenariosSchema.shape).sort());
  });

  it('navega por pestañas y aplica presets de red', () => {
    render(<DevPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Modo desarrollo/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Aplicar preset Cortar la red' }));
    expect(getDevState().offline).toBe(true);

    fireEvent.click(screen.getByRole('tab', { name: 'Escenarios' }));
    expect(screen.getByRole('checkbox', { name: 'Pago rechazado' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Datos' }));
    expect(screen.getByRole('button', { name: 'Restablecer datos del mock' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Entorno' }));
    expect(screen.getByText('VITE_API_MOCKING')).toBeInTheDocument();
  });

  it('valida la ruta del override y no añade escenarios inválidos', () => {
    render(<DevPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Modo desarrollo/ }));
    fireEvent.change(screen.getByLabelText(/Ruta/), { target: { value: 'orders' } });
    fireEvent.click(screen.getByRole('button', { name: 'Añadir' }));

    expect(screen.getByRole('alert')).toHaveTextContent('empezar');
    expect(getDevState().overrides).toEqual([]);
  });

  it('añade un override con código HTTP y demora configurables', () => {
    render(<DevPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Modo desarrollo/ }));
    fireEvent.change(screen.getByLabelText(/Ruta/), { target: { value: '/contacts' } });
    fireEvent.change(screen.getByLabelText('Escenario'), { target: { value: 'server_error' } });
    fireEvent.change(screen.getByLabelText('Código HTTP'), { target: { value: '503' } });
    fireEvent.click(screen.getByRole('button', { name: 'Añadir' }));

    expect(getDevState().overrides).toEqual([
      { method: 'GET', path: '/contacts', kind: 'server_error', status: 503 },
    ]);

    fireEvent.change(screen.getByLabelText(/Ruta/), { target: { value: '/orders' } });
    fireEvent.change(screen.getByLabelText('Escenario'), { target: { value: 'slow' } });
    fireEvent.change(screen.getByLabelText('Demora (ms)'), { target: { value: '2500' } });
    fireEvent.click(screen.getByRole('button', { name: 'Añadir' }));

    expect(getDevState().overrides[1]).toEqual({ method: 'GET', path: '/orders', kind: 'slow', delayMs: 2500 });
  });

  it('registra peticiones con estado, duración y requestId del error', async () => {
    const request = apiRequest('/api/v1/orders/ord_1');
    recordRequestStart('req_log_1', request);
    await recordRequestEnd(
      'req_log_1',
      request,
      new Response(JSON.stringify({ requestId: 'req_500' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    expect(getRequestLogSnapshot()[0]).toMatchObject({
      method: 'GET',
      path: '/api/v1/orders/ord_1',
      status: 500,
      outcome: 'mocked',
      apiRequestId: 'req_500',
    });
    expect(getRequestLogSnapshot()[0]?.durationMs).not.toBeNull();
  });

  it('muestra el registro, lo pausa y lo vacía', () => {
    recordRequestStart('req_log_2', apiRequest('/api/v1/conversations'));
    render(<DevPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Modo desarrollo/ }));
    fireEvent.click(screen.getByRole('tab', { name: 'Registro' }));

    expect(screen.getByText('/api/v1/conversations')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pausar' }));
    recordRequestStart('req_log_3', apiRequest('/api/v1/contacts'));
    expect(getRequestLogSnapshot()).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Vaciar registro' }));
    expect(getRequestLogSnapshot()).toHaveLength(0);
  });

  it('limita el registro a las últimas 100 peticiones', () => {
    for (let index = 0; index < MAX_REQUEST_LOG_ENTRIES + 5; index += 1) {
      recordRequestStart(`req_cap_${index}`, apiRequest(`/api/v1/orders/${index}`));
    }
    expect(getRequestLogSnapshot()).toHaveLength(MAX_REQUEST_LOG_ENTRIES);
    expect(getRequestLogSnapshot()[0]?.path).toBe(`/api/v1/orders/${MAX_REQUEST_LOG_ENTRIES + 4}`);
  });

  it('restablece los datos del mock con confirmación', () => {
    db.products.pop();
    render(<DevPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Modo desarrollo/ }));
    fireEvent.click(screen.getByRole('tab', { name: 'Datos' }));
    fireEvent.click(screen.getByRole('button', { name: 'Restablecer datos del mock' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar: restablecer datos' }));

    expect(db.products.length).toBeGreaterThan(0);
    expect(screen.getByText(/Datos del mock restablecidos/)).toBeInTheDocument();
  });

  it('muestra la sesión simulada', () => {
    setMockAuthUser({
      id: 'usr_12345',
      email: 'carlos.mendoza@ejemplo.co',
      fullName: 'Carlos Mendoza',
      role: 'owner',
      tenantId: 'tenant_1',
      companyName: 'La Juguetería',
    });
    render(<DevPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Modo desarrollo/ }));
    fireEvent.click(screen.getByRole('tab', { name: 'Sesión' }));

    expect(screen.getByText('Carlos Mendoza')).toBeInTheDocument();
    expect(screen.getByText('carlos.mendoza@ejemplo.co')).toBeInTheDocument();
    expect(screen.getByText('La Juguetería')).toBeInTheDocument();
  });

  it('abre y cierra con Ctrl+Shift+D y Escape', async () => {
    render(<DevPanel />);
    fireEvent.keyDown(window, { key: 'd', ctrlKey: true, shiftKey: true });
    expect(await screen.findByRole('dialog', { name: 'Panel de desarrollo' })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Panel de desarrollo' })).not.toBeInTheDocument();
    });
  });
});
