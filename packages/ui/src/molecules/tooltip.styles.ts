/** Desplazamiento del tooltip respecto al punto de anclaje (el centro del lado elegido del disparador). */
export const TOOLTIP_POSITION = {
  top: '-translate-x-1/2 -translate-y-full',
  bottom: '-translate-x-1/2',
  left: '-translate-x-full -translate-y-1/2',
  right: '-translate-y-1/2',
} as const;

export const TOOLTIP_GAP_PX = 12;

export const TOOLTIP_BASE =
  'pointer-events-none fixed z-[var(--z-dropdown)] whitespace-nowrap rounded-lg bg-gray-900 px-2.5 py-1.5 text-xs font-medium text-white shadow-md dark:bg-gray-800';
