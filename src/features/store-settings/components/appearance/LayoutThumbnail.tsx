import React from 'react';
import type { StorefrontLayoutId } from '@/shared/storefront-theme';

type Block = { x: number; y: number; w: number; h: number; tone?: 'strong' | 'soft' };

const VIEW = { w: 120, h: 80 } as const;

/** Bloques esquemáticos de cada estructura (coordenadas en un lienzo de 120 × 80). */
const BLOCKS: Readonly<Record<StorefrontLayoutId, readonly Block[]>> = {
  catalog_grid: [
    { x: 8, y: 8, w: 104, h: 6, tone: 'strong' },
    ...[0, 1, 2, 3].flatMap((col) => [0, 1].map((row) => ({ x: 8 + col * 27, y: 22 + row * 28, w: 23, h: 24 }))),
  ],
  monoproduct_hero: [
    { x: 8, y: 8, w: 50, h: 40, tone: 'strong' },
    { x: 66, y: 12, w: 46, h: 7, tone: 'strong' },
    { x: 66, y: 24, w: 36, h: 4 },
    { x: 66, y: 36, w: 24, h: 8, tone: 'strong' },
    ...[0, 1, 2].map((col) => ({ x: 8 + col * 36, y: 56, w: 32, h: 16 })),
  ],
  editorial_magazine: [
    { x: 8, y: 8, w: 104, h: 26, tone: 'strong' },
    { x: 8, y: 40, w: 48, h: 32 },
    { x: 62, y: 40, w: 50, h: 14 },
    { x: 62, y: 58, w: 50, h: 14 },
  ],
  minimalist: [
    { x: 40, y: 10, w: 40, h: 4, tone: 'strong' },
    { x: 20, y: 24, w: 38, h: 48 },
    { x: 62, y: 24, w: 38, h: 48 },
  ],
  promotional_retail: [
    { x: 8, y: 8, w: 104, h: 14, tone: 'strong' },
    ...[0, 1, 2, 3].map((col) => ({ x: 8 + col * 27, y: 27, w: 23, h: 7, tone: 'soft' as const })),
    ...[0, 1, 2, 3, 4].flatMap((col) => [0, 1].map((row) => ({ x: 8 + col * 21, y: 40 + row * 20, w: 18, h: 17 }))),
  ],
  visual_shopping: [
    { x: 8, y: 8, w: 104, h: 24, tone: 'strong' },
    ...[0, 1, 2].flatMap((col) => [0, 1].map((row) => ({ x: 8 + col * 36, y: 38 + row * 20, w: 32, h: 17 }))),
  ],
};

const TONE_CLASS: Readonly<Record<NonNullable<Block['tone']> | 'base', string>> = {
  strong: 'fill-[var(--color-primary)] opacity-80',
  soft: 'fill-[var(--color-border)]',
  base: 'fill-[var(--color-border-strong,var(--color-border))]',
};

/** Miniatura decorativa de una estructura de tienda; el nombre y la descripción los da la opción que la contiene. */
export const LayoutThumbnail: React.FC<{ layoutId: StorefrontLayoutId }> = ({ layoutId }) => (
  <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} aria-hidden="true" focusable="false" className="block h-auto w-full">
    {BLOCKS[layoutId].map((block, index) => (
      <rect key={index} x={block.x} y={block.y} width={block.w} height={block.h} rx={2} className={TONE_CLASS[block.tone ?? 'base']} />
    ))}
  </svg>
);
