import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import { BotEditorPage } from '@/features/bot';
import { chatSlots } from './botSimulatorHarness';
import { TestDataRouter } from './TestDataRouter';

let currentRole: 'owner' | 'viewer' = 'owner';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: currentRole, tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const stubViewport = (isDesktop: boolean) => {
  window.matchMedia = vi.fn((query: string) => ({
    matches: isDesktop,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
};

const renderPage = (entry = '/bots/config/editar') => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <TestDataRouter initialEntries={[entry]}>
        <BotEditorPage chatSlots={chatSlots} />
      </TestDataRouter>
    </QueryClientProvider>,
  );
};

const SLOW = { timeout: 12000 };
const toolbar = () => within(screen.getByRole('toolbar'));
const loadedToolbar = async () => within(await screen.findByRole('toolbar', undefined, SLOW));
const nameInput = () => screen.findByLabelText(/nombre del bot/i, undefined, SLOW);

describe('Editor del bot (patrón P11): borrador, publicación e historial', () => {
  beforeEach(() => {
    db.reset();
    currentRole = 'owner';
    stubViewport(true);
  });
  afterEach(cleanup);

  it('lista las 5 tareas y abre una con el lienzo de prueba al lado', async () => {
    renderPage();
    expect(await screen.findByRole('button', { name: /identidad/i }, SLOW)).toBeTruthy();
    expect(screen.getAllByRole('listitem').length).toBeGreaterThanOrEqual(5);
    expect(screen.getByText(/prueba en vivo/i)).toBeTruthy();
  });

  it('guardar el borrador no cambia lo publicado; publicar sí', async () => {
    const published = db.botConfig.botName;
    renderPage('/bots/config/editar?task=identity');
    fireEvent.change(await nameInput(), { target: { value: 'Bot en borrador' } });
    fireEvent.click((await loadedToolbar()).getByRole('button', { name: /guardar borrador/i }));

    await waitFor(() => expect(db.botDraft?.botName).toBe('Bot en borrador'), SLOW);
    expect(db.botConfig.botName).toBe(published);

    const publish = toolbar().getByRole('button', { name: /^publicar$/i });
    await waitFor(() => expect((publish as HTMLButtonElement).disabled).toBe(false), SLOW);
    fireEvent.click(publish);
    await waitFor(() => expect(db.botConfig.botName).toBe('Bot en borrador'), SLOW);
    expect(db.botConfigVersions).toHaveLength(1);
  });

  it('restaurar una versión va al borrador y no publica', async () => {
    // La más reciente es la vigente (sin botón de restaurar); la antigua sí se puede restaurar.
    db.botConfigVersions = [
      { id: 'bcv_new', publishedAt: new Date('2026-10-02T10:00:00Z').toISOString(), publishedByName: 'Marvin', config: db.botConfig },
      {
        id: 'bcv_old',
        publishedAt: new Date('2026-10-01T10:00:00Z').toISOString(),
        publishedByName: 'Marvin',
        config: { ...db.botConfig, botName: 'Bot antiguo' },
      },
    ];
    const published = db.botConfig.botName;
    renderPage();
    fireEvent.click(await (await loadedToolbar()).findByRole('button', { name: /historial del bot/i }, SLOW));
    fireEvent.click(await screen.findByRole('button', { name: /restaurar la versión/i }, SLOW));
    fireEvent.click(await screen.findByRole('button', { name: /restaurar como borrador/i }, SLOW));

    await waitFor(() => expect(db.botDraft?.botName).toBe('Bot antiguo'), SLOW);
    expect(db.botConfig.botName).toBe(published);
  });

  it('un conflicto de versión (409) se avisa con reintento', async () => {
    renderPage('/bots/config/editar?task=identity');
    fireEvent.change(await nameInput(), { target: { value: 'Otro nombre' } });
    // Otra persona guardó antes: la revisión del servidor avanza.
    db.botDraftVersion += 1;
    fireEvent.click(toolbar().getByRole('button', { name: /guardar borrador/i }));
    expect(await screen.findByText(/otra persona modificó el bot/i, undefined, SLOW)).toBeTruthy();
  });

  it('sin permiso de edición el editor es de solo lectura', async () => {
    currentRole = 'viewer';
    renderPage();
    expect(await screen.findByText(/solo lectura/i, undefined, SLOW)).toBeTruthy();
    expect(((await loadedToolbar()).getByRole('button', { name: /guardar borrador/i }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('por debajo de lg la vista previa se abre en una hoja', async () => {
    stubViewport(false);
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /vista previa/i }, SLOW));
    expect(await screen.findByRole('dialog', { name: /prueba del bot/i }, SLOW)).toBeTruthy();
  });

  it('ofrece el recorrido de ayuda la primera vez y no lo repite una vez completado', async () => {
    renderPage();
    const dialog = await screen.findByRole('dialog', { name: /las tareas del bot/i }, SLOW);
    fireEvent.click(within(dialog).getByRole('button', { name: /^omitir$/i }));
    await waitFor(() => expect(db.botTourCompleted).toBe(true), SLOW);
    expect(screen.queryByRole('dialog', { name: /las tareas del bot/i })).toBeNull();

    fireEvent.click((await loadedToolbar()).getByRole('button', { name: /ayuda: recorrido del editor/i }));
    expect(await screen.findByRole('dialog', { name: /las tareas del bot/i }, SLOW)).toBeTruthy();
  });

  it('las sugerencias con IA se aplican solo al borrador y por acción explícita', async () => {
    db.botTourCompleted = true;
    const published = db.botConfig.botName;
    renderPage('/bots/config/editar?task=identity');
    fireEvent.click((await loadedToolbar()).getByRole('button', { name: /sugerencias con ia/i }));
    fireEvent.change(await screen.findByLabelText(/cómo debe sonar tu bot/i, undefined, SLOW), { target: { value: 'formal y profesional' } });
    fireEvent.click(screen.getByRole('button', { name: /pedir ideas/i }));
    fireEvent.click(await screen.findByRole('button', { name: /aplicar al borrador/i }, SLOW));

    await waitFor(() => expect((screen.getByRole('button', { name: /guardar borrador/i }) as HTMLButtonElement).disabled).toBe(false), SLOW);
    // Nada llega al servidor hasta guardar y publicar.
    expect(db.botDraft).toBeNull();
    expect(db.botConfig.botName).toBe(published);
  });

  it('deshacer y rehacer recorren los cambios del borrador sin guardar', async () => {
    db.botTourCompleted = true;
    const original = db.botConfig.botName;
    renderPage('/bots/config/editar?task=identity');
    const bar = await loadedToolbar();
    const undo = bar.getByRole('button', { name: /^deshacer$/i }) as HTMLButtonElement;
    const redo = bar.getByRole('button', { name: /^rehacer$/i }) as HTMLButtonElement;
    expect(undo.disabled).toBe(true);

    fireEvent.change(await nameInput(), { target: { value: 'Bot nuevo' } });
    await waitFor(() => expect(undo.disabled).toBe(false));
    fireEvent.click(undo);
    await waitFor(() => expect((screen.getByLabelText(/nombre del bot/i) as HTMLInputElement).value).toBe(original));
    expect(redo.disabled).toBe(false);

    fireEvent.click(redo);
    await waitFor(() => expect((screen.getByLabelText(/nombre del bot/i) as HTMLInputElement).value).toBe('Bot nuevo'));
    // Deshacer es solo del borrador en pantalla: no guarda nada.
    expect(db.botDraft).toBeNull();
  });
});
