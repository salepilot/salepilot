import { beforeEach, describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { resetAuditMock } from '@/mocks/auditDb';
import { setScenarios } from '@/mocks/scenarios';
import { resetUsersMock } from '@/mocks/usersHandlers';
import { clickOn, openAs, typeInto } from '@/test/openAs';
import { parseUsersParams, toUsersSearch } from '../lib/usersParams';

const REASON = 'Solicitud del propietario por correo';

describe('parámetros de la URL de usuarios', () => {
  it('descarta valores inválidos y omite los de por defecto', () => {
    expect(parseUsersParams(new URLSearchParams('status=otro&page=-3&q=ana'))).toEqual({ q: 'ana', status: null, tenantId: '', page: 1 });
    expect(toUsersSearch({ q: '', status: 'active', tenantId: '', page: 2 }).toString()).toBe('status=active&page=2');
  });
});

describe('Usuarios (pantalla)', { timeout: 30_000 }, () => {
  beforeEach(() => {
    resetUsersMock();
    resetAuditMock();
    setScenarios(null);
  });

  it('lista personas con el correo enmascarado y sin botón de revelar', async () => {
    await openAs('super@salepilot.test', '/usuarios');
    expect(await screen.findByRole('heading', { level: 1, name: 'Usuarios' })).toBeInTheDocument();
    expect(await screen.findByText('Mostrando 25 de 30')).toBeInTheDocument();
    expect(screen.getAllByText(/^[a-z]\*\*\*@ejemplo\.co$/).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /revelar|copiar/i })).not.toBeInTheDocument();
  });

  it('la búsqueda filtra y el vacío ofrece limpiar los filtros', async () => {
    await openAs('super@salepilot.test', '/usuarios');
    await screen.findByText('Mostrando 25 de 30');
    await typeInto(screen.getByLabelText('Buscar usuario'), 'zzz-no-existe');
    expect(await screen.findByText('Ningún usuario coincide', {}, { timeout: 4000 })).toBeInTheDocument();
    await clickOn(screen.getByRole('button', { name: 'Ver todos los usuarios' }));
    expect(await screen.findByText('Mostrando 25 de 30', {}, { timeout: 4000 })).toBeInTheDocument();
  });

  it('cambiar el rol exige confirmar con un motivo', async () => {
    await openAs('super@salepilot.test', '/usuarios');
    await clickOn(await screen.findByRole('button', { name: 'Cambiar el rol de Beatriz Rojas 2' }));
    const dialog = await screen.findByRole('dialog');
    await typeInto(within(dialog).getByLabelText('Nuevo rol'), 'viewer');
    const submit = within(dialog).getByRole('button', { name: 'Guardar rol' });
    expect(submit).toBeDisabled();
    await typeInto(within(dialog).getByLabelText(/Motivo del cambio/), REASON);
    await clickOn(submit);
    expect((await screen.findAllByText('Rol de Beatriz Rojas 2 actualizado.')).length).toBeGreaterThan(0);
  });

  it('no deja a un negocio sin su último propietario', async () => {
    await openAs('super@salepilot.test', '/usuarios');
    await clickOn(await screen.findByRole('button', { name: 'Cambiar el rol de Ana Gómez 1' }));
    const dialog = await screen.findByRole('dialog');
    await typeInto(within(dialog).getByLabelText('Nuevo rol'), 'agent');
    await typeInto(within(dialog).getByLabelText(/Motivo del cambio/), REASON);
    await clickOn(within(dialog).getByRole('button', { name: 'Guardar rol' }));
    expect(await screen.findByText('No se puede quitar al último propietario')).toBeInTheDocument();
  });

  it('restablecer el acceso pide motivo y confirma que se cerraron las sesiones', async () => {
    await openAs('super@salepilot.test', '/usuarios');
    await clickOn(await screen.findByRole('button', { name: 'Restablecer el acceso de Beatriz Rojas 2' }));
    const dialog = await screen.findByRole('dialog');
    const submit = within(dialog).getByRole('button', { name: 'Restablecer acceso' });
    expect(submit).toBeDisabled();
    await typeInto(within(dialog).getByLabelText(/Motivo del cambio/), REASON);
    await clickOn(submit);
    expect((await screen.findAllByText('Acceso de Beatriz Rojas 2 restablecido: sesiones cerradas.')).length).toBeGreaterThan(0);
  });

  it('soporte no puede otorgar administrador ni propietario', async () => {
    await openAs('support@salepilot.test', '/usuarios');
    await clickOn(await screen.findByRole('button', { name: 'Cambiar el rol de Beatriz Rojas 2' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('option', { name: 'Administrador' })).toBeDisabled();
    expect(within(dialog).getByRole('option', { name: 'Propietario' })).toBeDisabled();
    expect(within(dialog).getByRole('option', { name: 'Agente' })).toBeEnabled();
  });

  it('sin permiso de lectura no se muestra la sección', async () => {
    await openAs('design@salepilot.test', '/usuarios');
    expect(await screen.findByRole('heading', { level: 1, name: 'Sin permiso' })).toBeInTheDocument();
  });
});
