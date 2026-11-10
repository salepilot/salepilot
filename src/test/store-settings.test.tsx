import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider, useMutation } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { createStoreSettingsFixture } from '@/mocks/fixtures/storeSettings';
import { StoreSettingsPage } from '@/features/store-settings';
import { apiClient, ApiError } from '@/shared/api';
import { TestDataRouter } from './TestDataRouter';
import { AppearanceAccessCard } from '@/features/store-settings/components/appearance/AppearanceAccessCard';
import type { StoreSettings } from '@/features/store-settings/api/useStoreSettings';

let currentRole: 'owner' | 'viewer' = 'owner';
const upload = vi.hoisted(() => ({ fails: false }));

// jsdom y el fetch de Node no comparten FormData: la subida se simula en el hook y el endpoint se prueba aparte.
vi.mock('@/features/store-settings/api/useStoreSettings', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/store-settings/api/useStoreSettings')>();
  return {
    ...actual,
    useUploadStoreRut: () =>
      useMutation({
        mutationFn: async (file: File) => {
          if (upload.fails) throw new ApiError(500, 'server_error', 'caído', 'req_rut_9');
          return { rutFileName: file.name, rutFileUrl: `https://cdn.ejemplo.co/rut/${file.name}` };
        },
      }),
  };
});

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: currentRole, tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const renderPage = (entry = '/?tab=legal') => {  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });  return render(    <QueryClientProvider client={queryClient}>      <TestDataRouter initialEntries={[entry]}>        <StoreSettingsPage />      </TestDataRouter>    </QueryClientProvider>,  );};

const rutPdf = () => new File(['%PDF'], 'mi-rut.pdf', { type: 'application/pdf' });
const attachRut = async () => {
  const input = await screen.findByLabelText(/copia del documento rut/i);
  fireEvent.change(input, { target: { files: [rutPdf()] } });
  // El nombre aparece en el resumen de la fila y en el bloque del archivo.
  await screen.findAllByText('mi-rut.pdf');
};

const publishButton = () => screen.getByRole('button', { name: /^publicar tienda$/i });

describe('Feature: Mi tienda (datos legales y publicación)', () => {
  beforeEach(() => {
    db.reset();
    db.storeSettings = createStoreSettingsFixture({ published: false });
    currentRole = 'owner';
    upload.fails = false;
  });

  it('shows the requirements computed by the server and blocks publishing until the legal review is registered', async () => {
    renderPage('/');

    expect(await screen.findByRole('heading', { level: 1, name: /mi tienda/i })).toBeInTheDocument();
    // El RUT es opcional: con los datos del vendedor completos, solo la revisión legal queda pendiente.
    const review = await screen.findByRole('link', { name: /revisión legal registrada/i });
    expect(review.closest('li')).toHaveTextContent(/pendiente/i);
    expect(screen.getAllByText(/^pendiente$/i)).toHaveLength(1);
    // Lo cumplido va en una fila plegable, no en la lista de pendientes.
    expect(screen.getByRole('button', { name: /requisitos cumplidos/i })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText(/datos legales completos/i).closest('li')).toHaveTextContent(/cumplido/i);

    expect(publishButton()).toBeDisabled();
    expect(screen.getAllByText(/completa los requisitos pendientes/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /resolver requisito/i })).toHaveAttribute('href', '/store-settings?tab=legal');
    expect(screen.queryByRole('link', { name: /ver mi tienda/i })).toBeNull();
  });

  it('keeps the appearance editor entry point in the page header across every settings tab', async () => {
    renderPage('/?tab=legal');
    const appearanceLink = await screen.findByRole('link', { name: /editar apariencia/i });
    await screen.findByRole('tab', { name: /resumen/i });
    const tabNames = [/resumen/i, /datos legales/i, /políticas/i, /^pagos$/i, /compra y experiencia/i];

    for (const tabName of tabNames) {
      fireEvent.click(screen.getByRole('tab', { name: tabName }));
      expect(screen.getByRole('link', { name: /editar apariencia/i })).toHaveAttribute('href', '/store-settings/apariencia');
    }
    expect(appearanceLink).toHaveAttribute('href', '/store-settings/apariencia');
  });

  it('groups the assistant with the purchase experience and saves it from that tab', async () => {
    renderPage('/?tab=legal');
    expect(await screen.findByLabelText(/razón social/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /editar apariencia/i })).toHaveAttribute('href', '/store-settings/apariencia');
    expect(screen.queryByRole('switch', { name: /asistente en la tienda/i })).toBeNull();

    const wasEnabled = db.storeSettings.assistantEnabled;
    fireEvent.click(screen.getByRole('tab', { name: /compra y experiencia/i }));
    expect(screen.getByRole('link', { name: /editar apariencia/i })).toHaveAttribute('href', '/store-settings/apariencia');
    const assistant = await screen.findByRole('switch', { name: /asistente en la tienda/i });
    fireEvent.click(assistant);
    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));

    expect(await screen.findByText(/cambios guardados/i)).toBeInTheDocument();
    expect(db.storeSettings.assistantEnabled).toBe(!wasEnabled);
  });

  it('saves the assistant name and welcome message from the purchase experience tab', async () => {
    renderPage('/?tab=legal');
    expect(await screen.findByLabelText(/razón social/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /compra y experiencia/i }));

    const name = await screen.findByLabelText(/nombre del asesor/i);
    const welcome = screen.getByLabelText(/mensaje de bienvenida/i);
    fireEvent.change(name, { target: { value: 'Laura' } });
    fireEvent.change(welcome, { target: { value: 'Hola, soy Laura. Te ayudo a elegir.' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));

    expect(await screen.findByText(/cambios guardados/i)).toBeInTheDocument();
    expect(db.storeSettings.assistantDisplayName).toBe('Laura');
    expect(db.storeSettings.assistantWelcomeMessage).toBe('Hola, soy Laura. Te ayudo a elegir.');
  });

it('links each pending requirement to the tab that resolves it', async () => {    renderPage('/');    expect(await screen.findByRole('link', { name: /revisión legal registrada/i })).toHaveAttribute('href', '/store-settings?tab=legal');    expect(screen.queryByRole('link', { name: /datos legales completos/i })).toBeNull();    expect(screen.queryByRole('link', { name: /políticas de envío/i })).toBeNull();    expect(screen.getByRole('progressbar', { name: /avance de los requisitos/i })).toHaveAttribute('aria-valuemax', '6');  });  it('keeps the active tab in the URL and keeps what was typed when switching tabs', async () => {    renderPage();    const company = await screen.findByLabelText(/razón social/i);    fireEvent.change(company, { target: { value: 'Demo S.A.S.' } });    fireEvent.click(screen.getByRole('tab', { name: /políticas/i }));
    const shippingCard = await screen.findByRole('button', { name: /^política de envíos/i });
    fireEvent.click(shippingCard);
    const shippingPolicy = await screen.findByLabelText(/^política de envíos/i);
    fireEvent.change(shippingPolicy, { target: { value: 'Envíos en 3 días hábiles.' } });
    expect(screen.queryByLabelText(/razón social/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /datos legales/i }));
    expect(await screen.findByLabelText(/razón social/i)).toHaveValue('Demo S.A.S.');
    fireEvent.click(screen.getByRole('tab', { name: /políticas/i }));
    expect(await screen.findByLabelText(/^política de envíos/i)).toHaveValue('Envíos en 3 días hábiles.');  });  it('blocks publishing while there are unsaved changes and offers to save or discard them', async () => {    renderPage();    const date = await screen.findByLabelText(/fecha de revisión legal/i);    await attachRut();    fireEvent.change(date, { target: { value: '2026-10-20' } });    fireEvent.click(screen.getByRole('button', { name: /^guardar cambios$/i }));    await screen.findByText(/cambios guardados/i);    await waitFor(() => expect(publishButton()).toBeEnabled());    fireEvent.change(screen.getByLabelText(/razón social/i), { target: { value: 'Demo S.A.S.' } });    expect(await screen.findByRole('region', { name: /aviso de cambios sin guardar/i })).toBeInTheDocument();    expect(publishButton()).toBeDisabled();    fireEvent.click(screen.getByRole('button', { name: /descartar/i }));    await waitFor(() => expect(publishButton()).toBeEnabled());  });  it('validates the legal links before saving them from the policies tab', async () => {
    renderPage('/?tab=policies');
    const termsBefore = db.storeSettings.termsUrl;
    fireEvent.click(await screen.findByRole('button', { name: /^enlaces externos/i }));
    fireEvent.change(await screen.findByLabelText(/enlace externo de términos/i), { target: { value: 'no-es-url' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar enlaces/i }));

    expect(await screen.findByText(/empiece por http/i)).toBeInTheDocument();
    expect(db.storeSettings.termsUrl).toBe(termsBefore);
  });

  it('saves the legal review date, unlocks publishing and publishes after confirming', async () => {
    renderPage();
    const date = await screen.findByLabelText(/fecha de revisión legal/i);

    await attachRut();
    fireEvent.change(date, { target: { value: '2026-10-20' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));

    expect(await screen.findByText(/cambios guardados/i)).toBeInTheDocument();
    expect(db.storeSettings.legalReviewedDate).toBe('2026-10-20');
    await waitFor(() => expect(publishButton()).toBeEnabled());

    fireEvent.click(publishButton());
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/¿publicar la tienda\?/i)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /publicar tienda/i }));

    expect(await screen.findByText(/^publicada$/i)).toBeInTheDocument();
    expect(db.storeSettings.status).toBe('published');
    expect(screen.getByRole('link', { name: /ver mi tienda/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /despublicar tienda/i })).toBeInTheDocument();
  });

  it('distinguishes a saved appearance from a published appearance', async () => {
    const { data } = await apiClient.GET('/store-settings');
    if (!data) throw new Error('La configuración de la tienda no está disponible');

    const renderCard = (settings: StoreSettings) =>
      render(
        <TestDataRouter>
          <AppearanceAccessCard settings={settings} />
        </TestDataRouter>,
      );

    const { unmount } = renderCard(data);
    expect(screen.getByText(/apariencia guardada/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /editar apariencia/i })).toBeNull();
    unmount();

    renderCard({ ...data, status: 'published', publishedAppearance: data.appearance });
    expect(screen.getByText(/apariencia publicada/i)).toBeInTheDocument();
  });

  it('the public store configuration reflects what the panel saved', async () => {
    renderPage();
    const company = await screen.findByLabelText(/razón social/i);
    await attachRut();
    fireEvent.change(company, { target: { value: 'Demo Legal S.A.S.' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));
    await screen.findByText(/cambios guardados/i);

    const res = await fetch('/api/v1/store/config', { headers: { 'x-forwarded-host': 'la-jugueteria.localhost' } });
    const config = (await res.json()) as { legalData: { companyName: string } };
    expect(config.legalData.companyName).toBe('Demo Legal S.A.S.');
  });

  it('validates the fields in Spanish before sending', async () => {
    renderPage();
    const nit = await screen.findByLabelText(/^nit/i);
    fireEvent.change(nit, { target: { value: 'abc' } });
    fireEvent.change(screen.getByLabelText(/fecha de revisión legal/i), { target: { value: '2999-01-01' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));

    expect(await screen.findByText(/escribe un nit válido/i)).toBeInTheDocument();
    expect(db.storeSettings.version).toBe(1);
  });

  it('explains a version conflict and offers to reload', async () => {
    renderPage();
    const company = await screen.findByLabelText(/razón social/i);
    server.use(
      http.put('/api/v1/store-settings', () =>
        HttpResponse.json({ code: 'version_conflict', message: 'x', requestId: 'req_conf_3' }, { status: 409 }),
      ),
    );
    await attachRut();
    fireEvent.change(company, { target: { value: 'Otro Nombre S.A.S.' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));

    expect(await screen.findByText(/otra persona modificó la tienda/i)).toBeInTheDocument();
    expect(screen.getByText(/req_conf_3/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
  });

  it('is read only for roles that cannot edit', async () => {
    currentRole = 'viewer';
    renderPage();
    await screen.findByLabelText(/razón social/i);

    expect(screen.getByText(/puede ver esta pantalla, pero no modificarla/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/razón social/i)).toBeDisabled();
    expect(screen.queryByRole('button', { name: /guardar cambios/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /^publicar tienda$/i })).toBeNull();
  });

  it('shows an error with the request id and retry when the settings cannot be loaded', async () => {
    server.use(
      http.get('/api/v1/store-settings', () =>
        HttpResponse.json({ code: 'server_error', message: 'caído', requestId: 'req_set_8' }, { status: 500 }),
      ),
    );
    renderPage();
    expect(await screen.findByText(/no pudimos cargar la configuración de tu tienda/i)).toBeInTheDocument();
    expect(screen.getByText(/req_set_8/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
  });

  it('the server rejects publishing when requirements are missing even if the button were forced', async () => {
    const res = await fetch('/api/v1/store-settings/publish', { method: 'POST' });
    expect(res.status).toBe(422);
    const body = (await res.json()) as { code: string; details: { missing: string[] } };
    expect(body.code).toBe('store_not_ready');
    expect(body.details.missing).toEqual(['legal_review']);
    expect(db.storeSettings.status).toBe('draft');
  });
  describe('recordatorio del RUT', () => {
    it('reminds the owner to upload the RUT in Resumen, without blocking and linking to Datos legales', async () => {
      renderPage('/');
      expect(await screen.findByText(/recordatorio: sube la copia del rut/i)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /subir el rut/i })).toHaveAttribute('href', '/store-settings?tab=legal');
      expect(screen.getByText(/no bloquea publicar la tienda/i)).toBeInTheDocument();
    });

    it('does not remind once the RUT is registered', async () => {
      db.storeSettings = {
        ...db.storeSettings,
        legalData: { ...db.storeSettings.legalData, rutFileName: 'rut.pdf', rutFileUrl: 'https://cdn.ejemplo.co/rut/rut.pdf' },
      };
      renderPage('/');
      await screen.findByText(/requisitos para publicar/i);
      expect(screen.queryByText(/recordatorio: sube la copia del rut/i)).toBeNull();
    });

    it('does not remind roles that cannot edit', async () => {
      currentRole = 'viewer';
      renderPage('/');
      await screen.findByText(/requisitos para publicar/i);
      expect(screen.queryByText(/recordatorio: sube la copia del rut/i)).toBeNull();
    });
  });

  describe('filas plegables', () => {
    const row = (name: RegExp) => screen.getByRole('button', { name });

    it('Resumen groups the met requirements in a collapsed row and opens it on demand', async () => {
      renderPage('/');
      const group = await screen.findByRole('button', { name: /requisitos cumplidos/i });
      expect(group).toHaveAttribute('aria-expanded', 'false');
      expect(group).toHaveTextContent(/5 de 6/);
      fireEvent.click(group);
      expect(group).toHaveAttribute('aria-expanded', 'true');
    });

    it('Datos legales shows each row with its value, opens the first pending one and only one at a time', async () => {
      renderPage();
      await screen.findByLabelText(/razón social/i);
      // El vendedor está completo; el RUT falta, así que esa fila arranca abierta.
      expect(row(/^datos del vendedor/i)).toHaveTextContent(/completo/i);
      expect(row(/^datos del vendedor/i)).toHaveAttribute('aria-expanded', 'false');
      expect(row(/^régimen tributario y rut/i)).toHaveTextContent(/sin rut/i);
      expect(row(/^régimen tributario y rut/i)).toHaveAttribute('aria-expanded', 'true');
      expect(row(/^revisión legal/i)).toHaveTextContent(/sin fecha/i);
      fireEvent.click(row(/^datos del vendedor/i));
      expect(row(/^datos del vendedor/i)).toHaveAttribute('aria-expanded', 'true');
      expect(row(/^régimen tributario y rut/i)).toHaveAttribute('aria-expanded', 'false');

      fireEvent.click(screen.getByRole('tab', { name: /compra y experiencia/i }));
      expect(screen.getByRole('heading', { name: /experiencia de compra/i })).toBeInTheDocument();
      expect(screen.getByRole('switch', { name: /asistente en la tienda/i })).toHaveAttribute('aria-checked', 'true');
    });

    it('Datos legales opens the row with an error and marks it, keeping what was typed', async () => {
      renderPage();
      const company = await screen.findByLabelText(/razón social/i);
      fireEvent.change(company, { target: { value: '' } });
      fireEvent.click(screen.getByRole('button', { name: /^guardar cambios$/i }));

      expect(await screen.findByText(/escribe la razón social/i)).toBeInTheDocument();
      expect(row(/^datos del vendedor/i)).toHaveAttribute('aria-expanded', 'true');
      expect(row(/^datos del vendedor/i)).toHaveTextContent(/hay errores por corregir/i);
    });

    it('Políticas lists one row per document plus the legal links, each with its state', async () => {
      renderPage('/?tab=policies');
      for (const name of [
        /^términos y condiciones de compra/i,
        /^aviso de privacidad y tratamiento de datos/i,
        /^política de envíos/i,
        /^cambios y devoluciones/i,
        /^garantía/i,
        /^derecho de retracto/i,
        /^reversión del pago/i,
        /^peticiones, quejas y reclamos/i,
      ]) {
        const entry = await screen.findByRole('button', { name });
        expect(entry.closest('li')).toHaveTextContent(/completa/i);
      }
      expect(screen.getByText(/3 de 3 configurados/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^enlaces externos/i }).closest('li')).toHaveTextContent(/opcional/i);

      fireEvent.click(screen.getByRole('button', { name: /^política de envíos/i }));
      fireEvent.change(await screen.findByLabelText(/^política de envíos/i), { target: { value: '' } });
      fireEvent.click(screen.getByRole('button', { name: /guardar política/i }));

      expect(await screen.findByText(/política guardada\./i)).toBeInTheDocument();
      expect(db.storeSettings.policies.shipping).toBe('');
      expect(db.storeSettings.policiesVersion).toBe(2);

      fireEvent.click(screen.getByRole('button', { name: /todas las políticas/i }));
      expect(screen.getByRole('button', { name: /^política de envíos/i }).closest('li')).toHaveTextContent(/por completar/i);
    });

    it('Políticas shows the published version history', async () => {
      renderPage('/?tab=policies');
      const history = await screen.findByRole('button', { name: /historial de políticas/i });
      fireEvent.click(history);
      expect(await screen.findByText(/versión 1/i)).toBeInTheDocument();
      expect(screen.getByText(/vigente/i)).toBeInTheDocument();
    });
  });

  describe('copia del RUT', () => {
    const rutInput = async () => (await screen.findByLabelText(/copia del documento rut/i)) as HTMLInputElement;
    const pick = (input: HTMLInputElement, file: File) => fireEvent.change(input, { target: { files: [file] } });
    const save = () => fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));

    it('does not invent an attached RUT when the store has none', async () => {
      renderPage();
      await rutInput();
      expect(screen.queryByText(/RUT_2026_Verificado/i)).toBeNull();
      expect(screen.getByRole('button', { name: /adjuntar o cambiar rut/i })).toBeInTheDocument();
    });

    it('does not require the RUT: saving without it works and nothing blocks the legal data', async () => {
      renderPage();
      fireEvent.change(await screen.findByLabelText(/fecha de revisión legal/i), { target: { value: '2026-10-20' } });
      save();

      expect(await screen.findByText(/cambios guardados/i)).toBeInTheDocument();
      expect(screen.queryByText(/adjunta la copia del rut para guardar/i)).toBeNull();
      expect(db.storeSettings.version).toBe(2);
      expect(db.storeSettings.legalData.rutFileName ?? '').toBe('');
    });

    it('keeps the file in memory until saving, then uploads and links it', async () => {
      renderPage();
      await attachRut();
      expect(db.storeSettings.legalData.rutFileName ?? '').toBe('');

      save();
      expect(await screen.findByText(/cambios guardados/i)).toBeInTheDocument();
      expect(db.storeSettings.legalData.rutFileName).toBe('mi-rut.pdf');
    });

    it('does not expose the RUT in the public store configuration', async () => {
      renderPage();
      await attachRut();
      save();
      await screen.findByText(/cambios guardados/i);

      const res = await fetch('/api/v1/store/config', { headers: { 'x-forwarded-host': 'la-jugueteria.localhost' } });
      const body = await res.text();
      expect(body).not.toMatch(/rutFile|mi-rut\.pdf/);
    });

    it('lets the user remove a staged file and still save without it', async () => {
      renderPage();
      await attachRut();
      fireEvent.click(screen.getByRole('button', { name: /quitar el rut adjunto: mi-rut.pdf/i }));
      expect(screen.queryByText('mi-rut.pdf')).toBeNull();
      expect(screen.getByRole('button', { name: /adjuntar o cambiar rut/i })).toBeInTheDocument();
      fireEvent.change(screen.getByLabelText(/fecha de revisión legal/i), { target: { value: '2026-10-20' } });
      save();
      expect(await screen.findByText(/cambios guardados/i)).toBeInTheDocument();
      expect(db.storeSettings.legalData.rutFileName ?? '').toBe('');
    });

    it('rejects a file with an invalid type without staging it', async () => {
      renderPage();
      const input = await rutInput();
      pick(input, new File(['x'], 'rut.exe', { type: 'application/x-msdownload' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(/pdf, jpg o png válido/i);
      expect(screen.queryByText('rut.exe')).toBeNull();
    });

    it('rejects a file larger than 512 KB', async () => {
      renderPage();
      const input = await rutInput();
      pick(input, new File([new Uint8Array(512 * 1024 + 1)], 'grande.pdf', { type: 'application/pdf' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(/máximo 512 kb/i);
      expect(screen.queryByText('grande.pdf')).toBeNull();
    });

    it('shows the error with the request id and saves nothing when the upload fails', async () => {
      upload.fails = true;
      renderPage();
      await attachRut();
      save();

      expect(await screen.findByText(/no pudimos subir el rut/i)).toBeInTheDocument();
      expect(screen.getByText(/req_rut_9/)).toBeInTheDocument();
      expect(db.storeSettings.version).toBe(1);
    });
  });
});
