import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { resetSandboxMock } from '@/mocks/sandboxHandlers';
import { setScenarios } from '@/mocks/scenarios';
import { clickOn, openAs, typeInto } from '@/test/openAs';
import { formFromScenarios, scenariosFormSchema, scenariosFromForm } from '../lib/scenariosForm';

describe('formulario de escenarios', () => {
  const scenarios = { emptyState: true, forceError: false, latencyMs: 250, quotaExceeded: false, flagOverrides: { 'store.assistant': false } };

  it('va y vuelve del formulario sin perder datos', () => {
    const parsed = scenariosFormSchema.safeParse(formFromScenarios(scenarios));
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(scenariosFromForm(parsed.data)).toEqual(scenarios);
  });

  it('rechaza un retardo fuera de rango, claves inválidas y banderas repetidas', () => {
    const base = formFromScenarios(scenarios);
    expect(scenariosFormSchema.safeParse({ ...base, latencyMs: 20_000 }).success).toBe(false);
    expect(scenariosFormSchema.safeParse({ ...base, flags: [{ key: 'Mala Clave', enabled: true }] }).success).toBe(false);
    expect(scenariosFormSchema.safeParse({ ...base, flags: [{ key: 'a.b', enabled: true }, { key: 'a.b', enabled: false }] }).success).toBe(false);
  });
});

describe('Pruebas / Sandbox (pantalla)', { timeout: 30_000 }, () => {
  beforeEach(() => {
    resetSandboxMock();
    setScenarios(null);
  });

  it('muestra la salud por componente y el entorno', async () => {
    await openAs('dev@salepilot.test', '/pruebas');
    expect(await screen.findByRole('heading', { level: 1, name: 'Pruebas (Sandbox)' })).toBeInTheDocument();
    expect(await screen.findByText('Base de datos')).toBeInTheDocument();
    expect(screen.getByText('Entorno: Sandbox')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Revisar de nuevo' })).toBeInTheDocument();
  });

  it('guarda los escenarios y lo anuncia', async () => {
    await openAs('dev@salepilot.test', '/pruebas');
    const save = await screen.findByRole('button', { name: 'Guardar escenarios' });
    expect(save).toBeDisabled();
    await clickOn(screen.getByLabelText(/Listas vacías/));
    expect(save).toBeEnabled();
    await clickOn(save);
    expect(await screen.findByText('Escenarios guardados.')).toBeInTheDocument();
  });

  it('una clave de bandera inválida bloquea el guardado con un mensaje claro', async () => {
    await openAs('dev@salepilot.test', '/pruebas');
    await clickOn(await screen.findByRole('button', { name: 'Añadir bandera' }));
    await typeInto(screen.getByLabelText('Clave de la bandera'), 'Mala Clave');
    expect(await screen.findByText(/Usa el formato de una bandera/)).toBeInTheDocument();
    await clickOn(screen.getByLabelText(/Listas vacías/));
    expect(screen.getByRole('button', { name: 'Guardar escenarios' })).toBeEnabled();
    await clickOn(screen.getByRole('button', { name: 'Guardar escenarios' }));
    expect(screen.queryByText('Escenarios guardados.')).not.toBeInTheDocument();
  });

  it('sin sandbox:use no se muestra la sección', async () => {
    await openAs('design@salepilot.test', '/pruebas');
    expect(await screen.findByRole('heading', { level: 1, name: 'Sin permiso' })).toBeInTheDocument();
  });
});
