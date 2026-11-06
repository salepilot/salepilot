import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { db } from '@/mocks/db';
import { server } from '@/mocks/server';
import { AppearanceEditorPage } from '@/features/store-settings';
import { AUTOSAVE_DELAY_MS } from '@/features/store-settings/hooks/useAppearanceAutosave';
import { TestDataRouter } from './TestDataRouter';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: 'owner', tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const stubDesktop = () => {
  window.matchMedia = vi.fn((query: string) => ({
    matches: true,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
};

const renderPage = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <TestDataRouter initialEntries={['/store-settings/apariencia']}>
        <AppearanceEditorPage />
      </TestDataRouter>
    </QueryClientProvider>,
  );
};

const SLOW = { timeout: 12000 };
const AUTOSAVE_WAIT = { timeout: AUTOSAVE_DELAY_MS + 10000 };

/** Abre una tarea de la lista (cierra antes la que estuviera abierta). */
const openTask = async (name: RegExp) => {
  const done = screen.queryByRole('button', { name: /^listo$/i });
  if (done) fireEvent.click(done);
  fireEvent.click(await screen.findByRole('button', { name }));
};
const primaryColor = async () => {
  await openTask(/^colores/i);
  return screen.findByLabelText<HTMLInputElement>(/^color principal/i);
};
const otherColor = (current: string) => (current === '#1d4ed8' ? '#0f766e' : '#1d4ed8');
const openVersions = async () => {
  fireEvent.click(await screen.findByRole('button', { name: /^versiones publicadas$/i }));
  return screen.findByRole('dialog', { name: /versiones publicadas/i });
};

/** Siembra dos versiones publicadas: la actual (más reciente) y una anterior de otro color. */
const seedVersions = () => {
  const current = structuredClone(db.storeSettings.publishedAppearance);
  const older = structuredClone(current);
  older.colors.primary = otherColor(current.colors.primary);
  db.storeAppearanceVersions = [
    { id: 'apv_current', publishedAt: '2026-11-05T15:00:00.000Z', publishedByName: 'Carlos Mendoza', appearance: current },
    { id: 'apv_older', publishedAt: '2026-11-04T15:00:00.000Z', publishedByName: 'Ana Gómez', appearance: older },
  ];
  return { current, older };
};

describe('Memoria del editor de apariencia: autoguardado, historial y versiones', () => {
  beforeEach(() => {
    db.appearanceTourCompleted = true;
    stubDesktop();
    URL.createObjectURL = vi.fn(() => 'blob:vista-previa');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => vi.restoreAllMocks());

  it('autoguarda el borrador tras la pausa sin publicar la tienda', async () => {
    renderPage();
    const primary = await primaryColor();
    const next = otherColor(primary.value);
    const published = db.storeSettings.publishedAppearance.colors.primary;

    fireEvent.change(primary, { target: { value: next } });
    expect(db.storeSettings.appearance.colors.primary).not.toBe(next);

    await waitFor(() => expect(db.storeSettings.appearance.colors.primary).toBe(next), AUTOSAVE_WAIT);
    expect(db.storeSettings.publishedAppearance.colors.primary).toBe(published);
  }, 20000);

  it('deshacer sigue funcionando después de guardar', async () => {
    renderPage();
    const primary = await primaryColor();
    const initial = primary.value;
    const next = otherColor(initial);

    fireEvent.change(primary, { target: { value: next } });
    fireEvent.click(await screen.findByRole('button', { name: /^guardar$/i }));
    await waitFor(() => expect(db.storeSettings.appearance.colors.primary).toBe(next), SLOW);
    await waitFor(() => expect(screen.getByRole('button', { name: /^guardar$/i })).toBeDisabled(), SLOW);

    fireEvent.click(screen.getByRole('button', { name: /^deshacer/i }));
    await waitFor(() => expect(screen.getByLabelText(/^color principal/i)).toHaveValue(initial));
  }, 30000);

  it('un autoguardado fallido no pierde los cambios y muestra el error', async () => {
    server.use(
      http.patch('/api/v1/store-settings/appearance', () =>
        HttpResponse.json({ code: 'internal_error', message: 'Falla simulada', requestId: 'req_500' }, { status: 500 }),
      ),
    );
    renderPage();
    const primary = await primaryColor();
    const next = otherColor(primary.value);

    fireEvent.change(primary, { target: { value: next } });
    expect(await screen.findByText(/no pudimos guardar los cambios/i, undefined, AUTOSAVE_WAIT)).toBeInTheDocument();
    expect(screen.getByLabelText(/^color principal/i)).toHaveValue(next);
  }, 20000);

  it('un conflicto de versión detiene el autoguardado y ofrece recargar', async () => {
    let calls = 0;
    server.use(
      http.patch('/api/v1/store-settings/appearance', () => {
        calls += 1;
        return HttpResponse.json({ code: 'version_conflict', message: 'Conflicto', requestId: 'req_409' }, { status: 409 });
      }),
    );
    renderPage();
    const primary = await primaryColor();

    fireEvent.change(primary, { target: { value: otherColor(primary.value) } });
    expect(await screen.findByText(/otra persona modificó/i, undefined, AUTOSAVE_WAIT)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();

    await new Promise((resolve) => setTimeout(resolve, AUTOSAVE_DELAY_MS + 500));
    expect(calls).toBe(1);
  }, 25000);

  it('publicar crea una versión que aparece como la actual', async () => {
    renderPage();
    const primary = await primaryColor();
    fireEvent.change(primary, { target: { value: otherColor(primary.value) } });
    fireEvent.click(await screen.findByRole('button', { name: /^guardar$/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /publicar apariencia/i })).toBeEnabled(), SLOW);
    fireEvent.click(screen.getByRole('button', { name: /publicar apariencia/i }));
    await waitFor(() => expect(db.storeAppearanceVersions).toHaveLength(1), SLOW);

    const sheet = await openVersions();
    expect(await within(sheet).findByText(/publicada ahora/i)).toBeInTheDocument();
    expect(within(sheet).queryByRole('button', { name: /restaurar la versión/i })).not.toBeInTheDocument();
  }, 30000);

  it('sin publicaciones la lista muestra el estado vacío', async () => {
    renderPage();
    const sheet = await openVersions();
    expect(await within(sheet).findByText(/aún no has publicado/i)).toBeInTheDocument();
  });

  it('restaurar pide confirmación y cambia solo el borrador, no la tienda pública', async () => {
    const { current, older } = seedVersions();
    renderPage();
    await primaryColor();
    const sheet = await openVersions();

    fireEvent.click(await within(sheet).findByRole('button', { name: /restaurar la versión del/i }));
    const confirm = await screen.findByRole('dialog', { name: /restaurar esta versión/i });
    fireEvent.click(within(confirm).getByRole('button', { name: /^restaurar$/i }));

    await waitFor(() => expect(db.storeSettings.appearance.colors.primary).toBe(older.colors.primary), SLOW);
    expect(db.storeSettings.publishedAppearance.colors.primary).toBe(current.colors.primary);
    expect(await screen.findByText(/versión restaurada como borrador/i, undefined, SLOW)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText(/^color principal/i)).toHaveValue(older.colors.primary));
  }, 30000);

  it('si la versión ya no existe, restaurar muestra el aviso y no cambia el borrador', async () => {
    seedVersions();
    renderPage();
    const before = (await primaryColor()).value;
    const sheet = await openVersions();
    const restoreButton = await within(sheet).findByRole('button', { name: /restaurar la versión del/i });
    db.storeAppearanceVersions = [];

    fireEvent.click(restoreButton);
    const confirm = await screen.findByRole('dialog', { name: /restaurar esta versión/i });
    fireEvent.click(within(confirm).getByRole('button', { name: /^restaurar$/i }));

    expect(await within(confirm).findByText(/esa versión ya no está disponible/i, undefined, SLOW)).toBeInTheDocument();
    expect(db.storeSettings.appearance.colors.primary).toBe(before);
  }, 30000);

  it('un error al cargar las versiones ofrece reintento con el requestId', async () => {
    server.use(
      http.get('/api/v1/store-settings/appearance/versions', () =>
        HttpResponse.json({ code: 'internal_error', message: 'Falla simulada', requestId: 'req_lista' }, { status: 500 }),
      ),
    );
    renderPage();
    const sheet = await openVersions();
    expect(await within(sheet).findByText(/no pudimos cargar las versiones/i)).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
  });
});
