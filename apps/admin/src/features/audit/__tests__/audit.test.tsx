import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { resetAuditMock } from '@/mocks/auditDb';
import { setScenarios } from '@/mocks/scenarios';
import { clickOn, openAs, typeInto } from '@/test/openAs';
import { isRangeInverted, parseAuditParams, toApiRange, toAuditSearch } from '../lib/auditParams';

describe('parámetros de la URL de auditoría', () => {
  it('descarta fechas inválidas y conserva lo ajeno al listado', () => {
    const params = parseAuditParams(new URLSearchParams('from=2026-13-45&to=2026-11-02&action=flags.set'));
    expect(params).toMatchObject({ from: '', to: '2026-11-02', action: 'flags.set' });
    expect(toAuditSearch(params, new URLSearchParams('mock=slow')).toString()).toBe('mock=slow&action=flags.set&to=2026-11-02');
  });

  it('los días se leen en hora de Bogotá y un rango invertido se detecta', () => {
    expect(toApiRange({ from: '2026-11-01', to: '2026-11-02' })).toEqual({ from: '2026-11-01T00:00:00.000-05:00', to: '2026-11-02T23:59:59.999-05:00' });
    expect(isRangeInverted({ from: '2026-11-03', to: '2026-11-02' })).toBe(true);
  });
});

describe('Auditoría (pantalla)', { timeout: 30_000 }, () => {
  beforeEach(() => {
    resetAuditMock();
    setScenarios(null);
  });

  it('muestra la primera página y «Cargar más» agrega la siguiente', async () => {
    await openAs('super@salepilot.test', '/auditoria');
    expect(await screen.findByRole('heading', { level: 1, name: 'Auditoría' })).toBeInTheDocument();
    expect(await screen.findByText('Mostrando 50 registros; hay más')).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(50);
    await clickOn(screen.getByRole('button', { name: 'Cargar más registros' }));
    expect(await screen.findByText('Mostrando 100 registros; hay más')).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(100);
  });

  it('el filtro por acción acota el listado y el vacío ofrece limpiar', async () => {
    await openAs('super@salepilot.test', '/auditoria');
    await screen.findByText('Mostrando 50 registros; hay más');
    await typeInto(screen.getByLabelText('Acción'), 'flags.set');
    await waitFor(() => expect(screen.getByText('Mostrando 20 registros')).toBeInTheDocument(), { timeout: 3000 });
    await typeInto(screen.getByLabelText('Acción'), 'no.existe');
    expect(await screen.findByText('No hay registros con estos filtros', {}, { timeout: 3000 })).toBeInTheDocument();
    await clickOn(screen.getByRole('button', { name: 'Ver todos los registros' }));
    expect(await screen.findByText('Mostrando 50 registros; hay más')).toBeInTheDocument();
  });

  it('un rango de fechas invertido se avisa', async () => {
    await openAs('super@salepilot.test', '/auditoria');
    await screen.findByText('Mostrando 50 registros; hay más');
    await typeInto(screen.getByLabelText('Desde'), '2026-11-03');
    await typeInto(screen.getByLabelText('Hasta'), '2026-11-02');
    expect(await screen.findByText('La fecha inicial no puede ser posterior a la final.')).toBeInTheDocument();
  });

  it('no ofrece ninguna acción de escritura sobre los registros', async () => {
    await openAs('super@salepilot.test', '/auditoria');
    await screen.findByText('Mostrando 50 registros; hay más');
    expect(screen.queryByRole('button', { name: /editar|eliminar|borrar/i })).not.toBeInTheDocument();
  });

  it('sin permiso de lectura no se muestra la sección', async () => {
    await openAs('design@salepilot.test', '/auditoria');
    expect(await screen.findByRole('heading', { level: 1, name: 'Sin permiso' })).toBeInTheDocument();
  });
});
