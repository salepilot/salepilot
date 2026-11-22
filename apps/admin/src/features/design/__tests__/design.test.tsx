import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { resetAuditMock } from '@/mocks/auditDb';
import { resetDesignMock } from '@/mocks/designHandlers';
import { setScenarios } from '@/mocks/scenarios';
import { clickOn, openAs, typeInto } from '@/test/openAs';
import { contrastOnWhite, meetsAa } from '../lib/contrast';
import { formFromTokens, publishNoteSchema, tokensFormSchema, tokensFromForm } from '../lib/designForm';
import type { DesignTokens } from '../api/designSchema';

const TOKENS: DesignTokens = {
  palette: { primary: '#4f46e5', accent: '#0e7490', success: '#15803d', warning: '#b45309', danger: '#b91c1c' },
  fontPair: 'system',
  spacing: 'comfortable',
  radius: 'md',
  shadow: 'soft',
  density: 'comfortable',
  components: { button: { radius: 'xl', density: 'inherit' } },
};
const REASON = 'La paleta anterior se leía mejor';

describe('contraste y formulario de tokens', () => {
  it('calcula el contraste WCAG sobre blanco', () => {
    expect(contrastOnWhite('#000000')).toBeCloseTo(21, 0);
    expect(contrastOnWhite('#ffffff')).toBeCloseTo(1, 1);
    expect(contrastOnWhite('rojo')).toBeNull();
    expect(meetsAa('#4f46e5')).toBe(true);
    expect(meetsAa('#facc15')).toBe(false);
  });

  it('el formulario rechaza colores inválidos o sin contraste AA y vuelve al contrato en minúsculas', () => {
    const values = formFromTokens(TOKENS);
    expect(tokensFormSchema.safeParse(values).success).toBe(true);
    expect(tokensFormSchema.safeParse({ ...values, palette: { ...values.palette, warning: '#facc15' } }).success).toBe(false);
    expect(tokensFormSchema.safeParse({ ...values, palette: { ...values.palette, primary: 'azul' } }).success).toBe(false);
    const upper = { ...values, palette: { ...values.palette, primary: '#4F46E5' } };
    expect(tokensFromForm(upper).palette.primary).toBe('#4f46e5');
    // Un componente que hereda todo no viaja; el que fija algo, sí.
    expect(tokensFromForm(values).components).toEqual({ button: { radius: 'xl', density: 'inherit' } });
  });

  it('la nota de publicación va de 3 a 300 caracteres', () => {
    expect(publishNoteSchema.safeParse({ note: 'ab' }).success).toBe(false);
    expect(publishNoteSchema.safeParse({ note: 'Nueva paleta' }).success).toBe(true);
    expect(publishNoteSchema.safeParse({ note: 'x'.repeat(301) }).success).toBe(false);
  });
});

describe('Design Admin (pantalla)', { timeout: 40_000 }, () => {
  beforeEach(() => {
    resetDesignMock();
    resetAuditMock();
    setScenarios(null);
  });

  it('sin borrador muestra el historial y ofrece crearlo desde la versión activa', async () => {
    await openAs('super@salepilot.test', '/design-admin');
    expect(await screen.findByRole('heading', { level: 1, name: 'Design Admin' })).toBeInTheDocument();
    expect(await screen.findByText('Todavía no tienes un borrador')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 3, name: 'dsv_mock_1' })).toBeInTheDocument();
    expect(screen.getByText('Mostrando 2 versiones')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear borrador desde la versión activa' })).toBeInTheDocument();
  });

  it('edita el borrador: el contraste insuficiente bloquea guardar y un valor válido se guarda', async () => {
    await openAs('super@salepilot.test', '/design-admin');
    await clickOn(await screen.findByRole('button', { name: 'Crear borrador desde la versión activa' }));
    const save = await screen.findByRole('button', { name: 'Guardar borrador' });
    expect(save).toBeDisabled();
    expect(screen.getByText('Vista previa')).toBeInTheDocument();

    await typeInto(screen.getByLabelText('Aviso'), '#facc15');
    expect(await screen.findByText(/No cumple AA/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar borrador' })).toBeDisabled();

    await typeInto(screen.getByLabelText('Aviso'), '#b45309');
    await typeInto(screen.getByLabelText('Redondeo'), 'xl');
    const enabled = await screen.findByRole('button', { name: 'Guardar borrador' });
    expect(enabled).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeDisabled();
    await clickOn(enabled);
    expect(await screen.findByText('Borrador guardado.')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Publicar' })).toBeEnabled();
  });

  it('publicar exige una nota y deja la versión activa en el historial', async () => {
    await openAs('super@salepilot.test', '/design-admin');
    await clickOn(await screen.findByRole('button', { name: 'Crear borrador desde la versión activa' }));
    await clickOn(await screen.findByRole('button', { name: 'Publicar' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    const submit = screen.getByRole('button', { name: 'Publicar versión' });
    expect(submit).toBeDisabled();
    await typeInto(screen.getByLabelText(/Nota de la versión/), 'Paleta verde azulada');
    await clickOn(await screen.findByRole('button', { name: 'Publicar versión' }));
    expect((await screen.findAllByText('Versión publicada y activa.')).length).toBeGreaterThan(0);
    expect(await screen.findByText('Mostrando 3 versiones')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('volver a una versión anterior es una acción crítica: pide motivo y confirma', async () => {
    await openAs('super@salepilot.test', '/design-admin');
    await clickOn(await screen.findByRole('button', { name: 'Volver a esta versión (Por defecto)' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    const confirm = screen.getByRole('button', { name: 'Volver a esta versión' });
    expect(confirm).toBeDisabled();
    await typeInto(screen.getByLabelText(/Motivo del cambio/), REASON);
    await clickOn(await screen.findByRole('button', { name: 'Volver a esta versión' }));
    expect((await screen.findAllByText('Versión reactivada.')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('con el escenario de conflicto ofrece cargar lo más reciente', async () => {
    await openAs('super@salepilot.test', '/design-admin');
    await clickOn(await screen.findByRole('button', { name: 'Volver a esta versión (Por defecto)' }));
    await typeInto(await screen.findByLabelText(/Motivo del cambio/), REASON);
    setScenarios('conflict');
    await clickOn(screen.getByRole('button', { name: 'Volver a esta versión' }));
    expect(await screen.findByText('El historial cambió')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cargar la versión más reciente' })).toBeInTheDocument();
  });

  it('DESIGN_ADMIN edita pero no publica ni vuelve a versiones', async () => {
    await openAs('design@salepilot.test', '/design-admin');
    await clickOn(await screen.findByRole('button', { name: 'Crear borrador desde la versión activa' }));
    expect(await screen.findByRole('button', { name: 'Guardar borrador' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publicar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Volver a esta versión/ })).not.toBeInTheDocument();
    expect(screen.getByText('Tu rol puede editar el borrador, pero publicar exige otro permiso.')).toBeInTheDocument();
  });

  it('el servidor sin permiso (403) se explica en lugar de fallar', async () => {
    setScenarios('forbidden');
    await openAs('super@salepilot.test', '/design-admin');
    expect(await screen.findByText('Sin permiso para ver el diseño')).toBeInTheDocument();
  });

  it('sin design:read no se muestra la sección', async () => {
    await openAs('ops@salepilot.test', '/design-admin');
    expect(await screen.findByRole('heading', { level: 1, name: 'Sin permiso' })).toBeInTheDocument();
  });
});
