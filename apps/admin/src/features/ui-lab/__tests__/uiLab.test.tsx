import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { setScenarios } from '@/mocks/scenarios';
import { clickOn, openAs } from '@/test/openAs';
import { sortedCatalog } from '../components/catalog';
import { BENCH_WIDTHS, LAYERS } from '../lib/uiLab.constants';
import { readParams, writeParams } from '../lib/uiLabParams';

describe('parámetros del laboratorio', () => {
  it('descarta anchos y capas desconocidos y viaja por la URL', () => {
    expect(readParams(new URLSearchParams('ancho=999&capa=otra'))).toEqual({ width: 'free', layer: 'all', disabled: false });
    const params = readParams(new URLSearchParams('ancho=768&capa=atom&deshabilitado=1'));
    expect(params).toEqual({ width: 768, layer: 'atom', disabled: true });
    expect(writeParams(params).toString()).toBe('ancho=768&capa=atom&deshabilitado=1');
    expect(BENCH_WIDTHS).toEqual([360, 640, 768, 1024, 1280, 1536]);
  });

  it('el catálogo cubre las tres capas, sin identificadores repetidos', () => {
    const entries = sortedCatalog();
    expect(new Set(entries.map((entry) => entry.id)).size).toBe(entries.length);
    for (const layer of LAYERS) expect(entries.some((entry) => entry.layer === layer)).toBe(true);
  });
});

describe('Laboratorio UI (pantalla)', { timeout: 40_000 }, () => {
  beforeEach(() => setScenarios(null));

  it('lista los componentes reales de @salepilot/ui con su capa', async () => {
    await openAs('qa@salepilot.test', '/laboratorio-ui');
    expect(await screen.findByRole('heading', { level: 1, name: 'Laboratorio UI' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 2, name: 'Button' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Dialog' })).toBeInTheDocument();
    expect(screen.getByText(`Mostrando ${sortedCatalog().length} componentes`)).toBeInTheDocument();
  });

  it('el filtro de capa acota el catálogo', async () => {
    await openAs('qa@salepilot.test', '/laboratorio-ui');
    await clickOn(await screen.findByRole('button', { name: 'Organismos' }));
    expect(await screen.findByText('Mostrando 1 componentes')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'Button' })).not.toBeInTheDocument();
  });

  it('el banco de pruebas aplica el ancho y el estado deshabilitado', async () => {
    await openAs('qa@salepilot.test', '/laboratorio-ui');
    await clickOn(await screen.findByRole('button', { name: '360 px' }));
    expect(screen.getByRole('button', { name: '360 px' })).toHaveAttribute('aria-pressed', 'true');
    await clickOn(screen.getByLabelText('Probar deshabilitado'));
    expect(screen.getByLabelText('Probar deshabilitado')).toBeChecked();
    expect(screen.getAllByRole('button', { name: 'Acción' })[0]).toBeDisabled();
  });
});
