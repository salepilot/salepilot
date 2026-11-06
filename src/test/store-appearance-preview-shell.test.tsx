import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { StoreAppearancePreviewShell } from '@/app/pages';
import { DEFAULT_PREVIEW_STORE_CONFIG } from '@/app/pages/appearancePreview.constants';
import type { StoreConfig } from '@/shared/api';
import {
  DEFAULT_APPEARANCE,
  STORE_PREVIEW_UPDATE,
  buildAppearancePreviewUrl,
  readAppearancePreviewRequest,
} from '@/shared/storefront-theme';

const PANEL_ORIGIN = 'http://localhost:3000';

const previewConfig: StoreConfig = {
  ...DEFAULT_PREVIEW_STORE_CONFIG,
  businessName: 'Mi Tienda',
  appearance: { ...DEFAULT_APPEARANCE, templateId: 'showcase' },
  legalData: {
    ...DEFAULT_PREVIEW_STORE_CONFIG.legalData,
    companyName: 'Mi Tienda S.A.S.',
    address: 'Calle 1 # 2-3',
    phone: '+57 300 000 0000',
    supportEmail: 'hola@ejemplo.co',
  },
};

const renderShell = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<StoreAppearancePreviewShell panelOrigin={PANEL_ORIGIN} />}>
            <Route index element={<div>Inicio de muestra</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('Tienda real en modo vista previa', () => {
  it('construye la URL de la tienda con el origen del panel y la vuelve a leer', () => {
    const url = buildAppearancePreviewUrl('http://la-jugueteria.localhost:3000/?mock=storevisible', PANEL_ORIGIN);
    expect(url).toContain('preview=appearance');
    expect(readAppearancePreviewRequest(new URL(url).search)).toEqual({ panelOrigin: PANEL_ORIGIN });
    expect(readAppearancePreviewRequest('?preview=appearance&previewOrigin=javascript:alert(1)')).toBeNull();
    expect(readAppearancePreviewRequest('?preview=appearance')).toBeNull();
  });

  it('monta la tienda y aplica la configuración que llega del panel', async () => {
    const { container } = renderShell();

    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: { type: STORE_PREVIEW_UPDATE, config: previewConfig },
          origin: PANEL_ORIGIN,
          source: window,
        }),
      );
    });

    expect((await screen.findAllByText('Mi Tienda')).length).toBeGreaterThan(0);
    expect(await screen.findByText('Inicio de muestra')).toBeInTheDocument();
    expect(container.querySelector('[data-store-template="showcase"]')).not.toBeNull();
    expect(container.querySelector('footer')).not.toBeNull();
    expect(container.querySelector('[data-preview-interaction-guard]')).not.toBeNull();
  });
});
