import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { resetAuditMock } from '@/mocks/auditDb';
import { resetFlagsMock } from '@/mocks/flagsHandlers';
import { setScenarios } from '@/mocks/scenarios';
import { clickOn, openAs, typeInto } from '@/test/openAs';
import { changeFromValues, flagFormSchema, valuesFromFlag } from '../lib/flagForm';

const REASON = 'Despliegue gradual de la función';

describe('formulario de banderas', () => {
  const flag = { key: 'payments.in_chat', description: '', enabled: false, overrides: [{ scope: { kind: 'tenant' as const, id: 'ten_1' }, enabled: true }], version: 2 };

  it('convierte la bandera al formulario y de vuelta al contrato', () => {
    const values = { ...valuesFromFlag(flag), reason: REASON };
    expect(flagFormSchema.safeParse(values).success).toBe(true);
    expect(changeFromValues(values)).toEqual({ enabled: false, overrides: flag.overrides });
  });

  it('rechaza motivo corto, identificadores inválidos y excepciones repetidas', () => {
    const base = valuesFromFlag(flag);
    expect(flagFormSchema.safeParse({ ...base, reason: 'corto' }).success).toBe(false);
    expect(flagFormSchema.safeParse({ ...base, reason: REASON, overrides: [{ kind: 'tenant', id: 'con espacios', enabled: true }] }).success).toBe(false);
    const duplicated = { kind: 'segment' as const, id: 'beta', enabled: true };
    expect(flagFormSchema.safeParse({ ...base, reason: REASON, overrides: [duplicated, duplicated] }).success).toBe(false);
  });
});

describe('Flags (pantalla)', { timeout: 30_000 }, () => {
  beforeEach(() => {
    resetFlagsMock();
    resetAuditMock();
    setScenarios(null);
  });

  it('lista las banderas con su valor global y las excepciones', async () => {
    await openAs('super@salepilot.test', '/flags');
    expect(await screen.findByRole('heading', { level: 1, name: 'Flags' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 2, name: 'bookings.waitlist' })).toBeInTheDocument();
    expect(screen.getByText('Mostrando 8 banderas')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cambiar la bandera bookings.waitlist' })).toBeInTheDocument();
  });

  it('cambiar el valor exige un motivo y deja el aviso de éxito', async () => {
    await openAs('super@salepilot.test', '/flags');
    await clickOn(await screen.findByRole('button', { name: 'Cambiar la bandera bookings.waitlist' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    await clickOn(screen.getByLabelText('Activa para todos los negocios'));
    const submit = screen.getByRole('button', { name: 'Guardar y aplicar' });
    expect(submit).toBeDisabled();
    await typeInto(screen.getByLabelText(/Motivo del cambio/), REASON);
    await clickOn(submit);
    expect((await screen.findAllByText('Bandera «bookings.waitlist» actualizada.')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('una excepción nueva exige un identificador válido', async () => {
    await openAs('super@salepilot.test', '/flags');
    await clickOn(await screen.findByRole('button', { name: 'Cambiar la bandera bookings.waitlist' }));
    await clickOn(await screen.findByRole('button', { name: 'Añadir excepción' }));
    await typeInto(screen.getByLabelText(/Motivo del cambio/), REASON);
    expect(screen.getByRole('button', { name: 'Guardar y aplicar' })).toBeDisabled();
    await typeInto(screen.getByLabelText('Identificador'), 'ten_77');
    expect(await screen.findByRole('button', { name: 'Guardar y aplicar' })).toBeEnabled();
  });

  it('con el escenario de conflicto ofrece cargar la versión más reciente', async () => {
    await openAs('super@salepilot.test', '/flags');
    await clickOn(await screen.findByRole('button', { name: 'Cambiar la bandera bookings.waitlist' }));
    await clickOn(await screen.findByLabelText('Activa para todos los negocios'));
    await typeInto(screen.getByLabelText(/Motivo del cambio/), REASON);
    setScenarios('conflict');
    await clickOn(screen.getByRole('button', { name: 'Guardar y aplicar' }));
    expect(await screen.findByText('Alguien cambió esta bandera mientras la editabas')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cargar la versión más reciente' })).toBeInTheDocument();
  });

  it('sin flags:write es de solo lectura', async () => {
    await openAs('ops@salepilot.test', '/flags');
    expect(await screen.findByText('Tu rol puede ver las banderas, pero no cambiarlas.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Cambiar la bandera/ })).not.toBeInTheDocument();
  });

  it('si el servidor responde sin permiso (403) lo explica en lugar de fallar', async () => {
    setScenarios('forbidden');
    await openAs('super@salepilot.test', '/flags');
    expect(await screen.findByText('Sin permiso para ver las banderas')).toBeInTheDocument();
  });

  it('sin permiso de lectura no se muestra la sección', async () => {
    await openAs('design@salepilot.test', '/flags');
    expect(await screen.findByRole('heading', { level: 1, name: 'Sin permiso' })).toBeInTheDocument();
  });
});
