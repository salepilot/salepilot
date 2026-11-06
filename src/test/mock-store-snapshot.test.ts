import { describe, expect, it } from 'vitest';
import { db } from '@/mocks/db';
import { STORE_SNAPSHOT_PARAM, applyStoreSnapshot, buildStoreSnapshot, readStoreSnapshot } from '@/mocks/panel/storeSnapshot';
import { toStoreSettings } from '@/mocks/storeSettingsHandlers';
import { createAppearanceForTemplate } from '@/shared/storefront-theme';

const hashFor = (snapshot: string) => `#${STORE_SNAPSHOT_PARAM}=${snapshot}`;

describe('Mock: la tienda recibe lo que el panel publicó (otro host = otra base simulada)', () => {
  it('la dirección pública publicada lleva la captura; en borrador no', () => {
    db.storeSettings = { ...db.storeSettings, status: 'draft' };
    expect(toStoreSettings().publicUrl).not.toContain(STORE_SNAPSHOT_PARAM);

    db.storeSettings = { ...db.storeSettings, status: 'published' };
    const url = new URL(toStoreSettings().publicUrl);
    expect(url.searchParams.get('mock')).toBe('storevisible');
    expect(new URLSearchParams(url.hash.slice(1)).get(STORE_SNAPSHOT_PARAM)).toBeTruthy();
  });

  it('aplica la apariencia publicada, los datos legales y las políticas a la base de la tienda', () => {
    const published = createAppearanceForTemplate('showcase');
    const snapshot = buildStoreSnapshot({
      ...db.storeSettings,
      publishedAppearance: published,
      legalData: { ...db.storeSettings.legalData, companyName: 'Nueva Razón S.A.S.' },
      policies: { ...db.storeSettings.policies, shipping: 'Envíos en 2 días.' },
    });

    // La tienda arranca con su propia base: el borrador y el RUT del panel no viajan.
    db.storeSettings = {
      ...db.storeSettings,
      publishedAppearance: createAppearanceForTemplate('essential'),
      legalData: { ...db.storeSettings.legalData, rutFileName: 'rut-local.pdf' },
    };
    applyStoreSnapshot(hashFor(snapshot));

    expect(db.storeSettings.publishedAppearance.templateId).toBe('showcase');
    expect(db.storeSettings.legalData.companyName).toBe('Nueva Razón S.A.S.');
    expect(db.storeSettings.policies.shipping).toBe('Envíos en 2 días.');
    expect(db.storeSettings.legalData.rutFileName).toBe('rut-local.pdf');
  });

  it('la captura no lleva el RUT ni el borrador de la apariencia', () => {
    const snapshot = buildStoreSnapshot({
      ...db.storeSettings,
      legalData: { ...db.storeSettings.legalData, rutFileName: 'secreto.pdf', rutFileUrl: 'https://cdn.ejemplo.co/rut/secreto.pdf' },
    });
    const decoded = Buffer.from(snapshot.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    expect(decoded).not.toMatch(/rutFile|secreto/);
    expect(decoded).not.toMatch(/"appearance"/);
  });

  it('ignora una captura dañada o inválida y deja la base como estaba', () => {
    const before = JSON.stringify(db.storeSettings.publishedAppearance);
    expect(readStoreSnapshot('#mockstore=%%%')).toBeNull();
    expect(readStoreSnapshot(hashFor('eyJhIjoxfQ'))).toBeNull();
    applyStoreSnapshot(hashFor('eyJhIjoxfQ'));
    expect(JSON.stringify(db.storeSettings.publishedAppearance)).toBe(before);
  });
});
