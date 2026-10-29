import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { fireEvent, render, screen } from '@testing-library/react';
import { db } from '@/mocks/db';
import { getDevState, resetDevState, updateDevState } from '@/mocks/devState';
import { DevPanel } from '@/mocks/panel/DevPanel';
import { persistedScenariosSchema, startScenarioPersistence } from '@/mocks/panel/persistence';

describe('Panel de escenarios del mock', () => {
  beforeEach(() => {
    db.reset();
    resetDevState();
    sessionStorage.clear();
  });
  afterEach(() => sessionStorage.clear());

  it('abre el panel y activa «Sin conexión»', () => {
    render(<DevPanel />);
    const trigger = screen.getByRole('button', { name: /Solo desarrollo/ });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sin conexión' }));
    expect(getDevState().offline).toBe(true);
  });

  it('añade y quita un override por endpoint', () => {
    render(<DevPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Solo desarrollo/ }));
    fireEvent.change(screen.getByLabelText(/Ruta/), { target: { value: '/orders' } });
    fireEvent.click(screen.getByRole('button', { name: 'Añadir' }));
    expect(getDevState().overrides).toEqual([{ method: 'GET', path: '/orders', kind: 'empty' }]);
    fireEvent.click(screen.getByRole('button', { name: 'Quitar GET /orders' }));
    expect(getDevState().overrides).toEqual([]);
  });

  it('guarda los escenarios en sessionStorage y los restaura', () => {
    const stop = startScenarioPersistence('');
    render(<DevPanel />);
    fireEvent.click(screen.getByRole('button', { name: /Solo desarrollo/ }));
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
    fireEvent.click(screen.getByRole('button', { name: /Solo desarrollo/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sin conexión' }));
    stop();
    const stored = z.record(z.string(), z.unknown()).parse(JSON.parse(sessionStorage.getItem('salepilot.mock.scenarios.v1') ?? '{}'));
    // Solo claves de escenario: ni storeSettings (datos del negocio) ni sesión.
    expect(Object.keys(stored).sort()).toEqual(Object.keys(persistedScenariosSchema.shape).sort());
  });
});
