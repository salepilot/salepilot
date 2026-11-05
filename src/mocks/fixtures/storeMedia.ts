import type { components } from '@/shared/api';

export type StoreMediaAsset = components['schemas']['StoreMediaAsset'];

/** Imágenes de ejemplo de la biblioteca: el negocio ya las subió antes de abrir el editor. */
export const storeMediaFixture: readonly StoreMediaAsset[] = [
  {
    id: 'media_jugueteria_portada',
    url: 'https://placehold.co/1600x900/e0e7ff/1e3a8a?text=Portada',
    fileName: 'portada-jugueteria.webp',
    width: 1600,
    height: 900,
    createdAt: '2026-10-28T14:10:00.000Z',
  },
  {
    id: 'media_jugueteria_logo',
    url: 'https://placehold.co/800x800/e0e7ff/1e3a8a?text=Logo',
    fileName: 'logo-jugueteria.png',
    width: 800,
    height: 800,
    createdAt: '2026-10-27T10:30:00.000Z',
  },
  {
    id: 'media_jugueteria_taller',
    url: 'https://placehold.co/1600x1000/e0e7ff/1e3a8a?text=Taller',
    fileName: 'taller-de-manualidades.jpg',
    width: 1600,
    height: 1000,
    createdAt: '2026-10-25T16:45:00.000Z',
  },
];
