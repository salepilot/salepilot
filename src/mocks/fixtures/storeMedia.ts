import type { components } from '@/shared/api';
import { PHOTOS, pexelsPhotoUrl } from './jugueteria/images';

export type StoreMediaAsset = components['schemas']['StoreMediaAsset'];

/**
 * Imágenes de ejemplo de la biblioteca: fotos libres de Pexels (https://www.pexels.com/license/) y
 * un logotipo de marcador de posición. El negocio ya las subió antes de abrir el editor.
 */
export const storeMediaFixture: readonly StoreMediaAsset[] = [
  {
    id: 'media_jugueteria_portada',
    url: pexelsPhotoUrl(PHOTOS.blocksGirls, 1600, 900),
    fileName: 'portada-jugueteria.webp',
    width: 1600,
    height: 900,
    createdAt: '2026-10-28T14:10:00.000Z',
  },
  {
    id: 'media_jugueteria_logo',
    url: 'https://placehold.co/800x800/be123c/ffffff?text=LJ',
    fileName: 'logo-jugueteria.png',
    width: 800,
    height: 800,
    createdAt: '2026-10-27T10:30:00.000Z',
  },
  {
    id: 'media_jugueteria_taller',
    url: pexelsPhotoUrl(PHOTOS.clayKids, 1600, 1000),
    fileName: 'taller-de-manualidades.jpg',
    width: 1600,
    height: 1000,
    createdAt: '2026-10-25T16:45:00.000Z',
  },
  {
    id: 'media_jugueteria_juegos',
    url: pexelsPhotoUrl(PHOTOS.toysOnFloor, 1600, 1000),
    fileName: 'juegos-de-madera.jpg',
    width: 1600,
    height: 1000,
    createdAt: '2026-10-24T09:20:00.000Z',
  },
  {
    id: 'media_jugueteria_arte',
    url: pexelsPhotoUrl(PHOTOS.artMaterials, 1600, 1000),
    fileName: 'materiales-de-arte.jpg',
    width: 1600,
    height: 1000,
    createdAt: '2026-10-23T11:05:00.000Z',
  },
];
