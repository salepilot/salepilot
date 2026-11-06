// @vitest-environment jsdom
import type React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { axe } from 'jest-axe';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { components } from '@/shared/api';
import { server } from '@/mocks/server';
import { MarketingLandingPage } from '@/app/pages/MarketingLandingPage';
import { analytics } from '@/shared/analytics';
import { PreviewModeProvider } from '@/shared/commerce';
import { CONSENT_STORAGE_KEY, consentStore } from '@/shared/consent';
import { CookieConsentManager } from '@/shared/consent/CookieConsentManager';
import { StorefrontRoot } from '@/features/storefront/components/StorefrontRoot';
import { t } from '@/shared/i18n';
import { ThemeProvider } from '@/shared/theme';
import { DEFAULT_APPEARANCE } from '@/shared/storefront-theme';

const STORE_CONFIG: components['schemas']['StoreConfig'] = {
  businessName: 'Tienda Moda Demo',
  currency: 'COP',
  policies: {
    terms: 'Términos de prueba.',
    privacy: 'Privacidad de prueba.',
    shipping: 'Envíos en 2 a 5 días.',
    returns: 'Devoluciones en 30 días.',
    warranty: 'Garantía de 90 días.',
    rightOfWithdrawal: 'Retracto según la ley.',
    paymentReversal: 'Reversión del pago.',
    pqr: 'PQR de prueba.',
  },
  policiesVersion: 1,
  policiesUpdatedAt: '2026-11-05T15:00:00Z',
  legalData: { companyName: 'Tienda Moda S.A.S.', nit: '900.123.456-7', address: 'Calle 100 # 15-20, Bogotá', phone: '+576013000000', supportEmail: 'soporte@tiendamoda.co' },
  pqrChannelUrl: 'https://tiendamoda.co/pqr',
  termsUrl: 'https://tiendamoda.co/terminos',
  privacyUrl: 'https://tiendamoda.co/privacidad',
  assistant: { enabled: false },
  appearance: DEFAULT_APPEARANCE,
};

/** La tienda mock está en borrador; se publica una de prueba para que el pie y el aviso se pinten. */
const publishStore = () => {
  server.use(
    http.get('/api/v1/store/config', () => HttpResponse.json(STORE_CONFIG)),
    http.get('/api/v1/store/categories', () => HttpResponse.json({ items: [], nextCursor: null })),
  );
};

/** El almacén es único por página: para volver a «sin decisión» se borra lo guardado y se avisa como otra pestaña. */
const resetConsent = () => {
  localStorage.clear();
  act(() => {
    window.dispatchEvent(new StorageEvent('storage'));
    consentStore.closePreferences();
  });
};

const saved = (): unknown => {
  const raw = localStorage.getItem(CONSENT_STORAGE_KEY);
  return raw === null ? null : JSON.parse(raw);
};

const banner = () => screen.queryByRole('region', { name: t('consent.banner.title') });
const button = (name: string) => screen.getByRole('button', { name });

describe('Aviso de cookies', () => {
  beforeEach(resetConsent);
  afterEach(cleanup);

  it('aparece sin decisión, con la analítica apagada y sin nada guardado', () => {
    render(<CookieConsentManager />);
    expect(banner()).not.toBeNull();
    expect(analytics.getConsent()).toBe(false);
    expect(saved()).toBeNull();
  });

  it('aceptar y rechazar tienen el mismo peso visual y el mismo número de clics', () => {
    render(<CookieConsentManager />);
    const accept = button(t('consent.banner.acceptAll'));
    const reject = button(t('consent.banner.rejectAll'));
    expect(accept.className).toBe(reject.className);
    expect(button(t('consent.banner.configure'))).toBeDefined();
  });

  it('rechazar no esenciales cierra el aviso y deja todo apagado', () => {
    render(<CookieConsentManager />);
    fireEvent.click(button(t('consent.banner.rejectAll')));
    expect(banner()).toBeNull();
    expect(saved()).toMatchObject({ choices: { preferences: false, analytics: false, marketing: false } });
    expect(analytics.getConsent()).toBe(false);
  });

  it('aceptar todas cierra el aviso y enciende la analítica', () => {
    render(<CookieConsentManager />);
    fireEvent.click(button(t('consent.banner.acceptAll')));
    expect(banner()).toBeNull();
    expect(saved()).toMatchObject({ choices: { preferences: true, analytics: true, marketing: true } });
    expect(analytics.getConsent()).toBe(true);
  });

  it('con una decisión vigente no vuelve a aparecer', () => {
    consentStore.rejectAll();
    render(<CookieConsentManager />);
    expect(banner()).toBeNull();
  });

  it('muestra el enlace a la política solo cuando quien lo monta lo aporta', () => {
    const { unmount } = render(<CookieConsentManager />);
    expect(screen.queryByRole('link')).toBeNull();
    unmount();
    render(<CookieConsentManager policyLink={<a href="/privacidad">{t('storefront.footer.privacy')}</a>} />);
    expect(screen.getByRole('link', { name: t('storefront.footer.privacy') }).getAttribute('href')).toBe('/privacidad');
  });

  it('no tiene violaciones de accesibilidad', async () => {
    const { container } = render(<CookieConsentManager />);
    expect((await axe(container)).violations).toEqual([]);
  });
});

describe('Preferencias de cookies', () => {
  beforeEach(resetConsent);
  afterEach(cleanup);

  const openFromBanner = () => {
    render(<CookieConsentManager />);
    fireEvent.click(button(t('consent.banner.configure')));
    return screen.getByRole('dialog');
  };

  it('«Configurar» abre las categorías con todo lo opcional apagado y las necesarias sin interruptor', () => {
    const dialog = openFromBanner();
    expect(banner()).toBeNull();
    const switches = within(dialog).getAllByRole('switch');
    expect(switches).toHaveLength(3);
    for (const item of switches) expect((item as HTMLInputElement).checked).toBe(false);
    expect(within(dialog).getByText(t('consent.categories.necessary.label'))).toBeDefined();
    expect(within(dialog).getByText(t('consent.dialog.alwaysOn'))).toBeDefined();
    expect(saved()).toBeNull();
  });

  it('«Guardar mi selección» persiste solo lo elegido', () => {
    const dialog = openFromBanner();
    fireEvent.click(within(dialog).getByRole('switch', { name: new RegExp(t('consent.categories.analytics.label')) }));
    fireEvent.click(within(dialog).getByRole('button', { name: t('consent.dialog.save') }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(saved()).toMatchObject({ choices: { preferences: false, analytics: true, marketing: false } });
    expect(analytics.getConsent()).toBe(true);
  });

  it('desde el diálogo también se puede rechazar o aceptar todo', () => {
    const dialog = openFromBanner();
    fireEvent.click(within(dialog).getByRole('button', { name: t('consent.dialog.acceptAll') }));
    expect(saved()).toMatchObject({ choices: { preferences: true, analytics: true, marketing: true } });
    act(() => consentStore.openPreferences());
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: t('consent.dialog.rejectAll') }));
    expect(saved()).toMatchObject({ choices: { preferences: false, analytics: false, marketing: false } });
    expect(analytics.getConsent()).toBe(false);
  });

  it('cerrar sin guardar no cambia la decisión y el aviso sigue pendiente', () => {
    const dialog = openFromBanner();
    fireEvent.click(within(dialog).getByRole('switch', { name: new RegExp(t('consent.categories.marketing.label')) }));
    fireEvent.click(within(dialog).getByRole('button', { name: t('ui.closeDialog') }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(saved()).toBeNull();
    expect(banner()).not.toBeNull();
  });

  it('reabrir para retirar el permiso muestra lo decidido y permite apagarlo', () => {
    render(<CookieConsentManager />);
    act(() => consentStore.acceptAll());
    act(() => consentStore.openPreferences());
    const dialog = screen.getByRole('dialog');
    const switches = within(dialog).getAllByRole('switch');
    for (const item of switches) expect((item as HTMLInputElement).checked).toBe(true);
    fireEvent.click(within(dialog).getByRole('switch', { name: new RegExp(t('consent.categories.analytics.label')) }));
    fireEvent.click(within(dialog).getByRole('button', { name: t('consent.dialog.save') }));
    expect(saved()).toMatchObject({ choices: { preferences: true, analytics: false, marketing: true } });
    expect(analytics.getConsent()).toBe(false);
  });
});

describe('Dónde vive el consentimiento', () => {
  beforeEach(resetConsent);
  afterEach(cleanup);

  it('la landing ofrece «Preferencias de cookies» en el pie y abre el diálogo', () => {
    render(
      <ThemeProvider>
        <MarketingLandingPage />
      </ThemeProvider>,
    );
    expect(banner()).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t('consent.footerLink') }));
    expect(screen.getByRole('dialog', { name: t('consent.dialog.title') })).toBeDefined();
  });

  const renderStore = (wrap: (children: React.ReactNode) => React.ReactNode = (children) => children) => {
    publishStore();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    return render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          {wrap(
            <StorefrontRoot>
              <p>Contenido</p>
            </StorefrontRoot>,
          )}
        </MemoryRouter>
      </QueryClientProvider>,
    );
  };

  it('la tienda pública monta el aviso con el enlace a su política de privacidad y el enlace del pie', async () => {
    renderStore();
    expect(await screen.findByRole('region', { name: t('consent.banner.title') })).toBeDefined();
    const region = screen.getByRole('region', { name: t('consent.banner.title') });
    expect(await within(region).findByRole('link', { name: t('storefront.footer.privacy') })).toBeDefined();
    expect(await screen.findByRole('button', { name: t('consent.footerLink') })).toBeDefined();
  });

  it('la vista previa del editor de la tienda no monta el aviso', async () => {
    renderStore((children) => <PreviewModeProvider>{children}</PreviewModeProvider>);
    expect(screen.getByText('Contenido')).toBeDefined();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(banner()).toBeNull();
  });
});
