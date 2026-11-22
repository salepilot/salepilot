/** Anchos máximos del diálogo (en packages/ui, R10-CP-06) y posiciones del panel lateral (clases de diseño). */
export { DIALOG_MAX_WIDTH } from '@salepilot/ui/organisms/dialog.styles';

export const SHEET_POSITION = {
  bottom: 'w-full max-w-lg mx-auto mt-auto mb-0 rounded-t-3xl rounded-b-none border-t border-[var(--color-border)] animate-slide-up',
  right: 'w-full max-w-sm ml-auto mr-0 h-full rounded-l-2xl rounded-r-none border-l border-[var(--color-border)] animate-slide-left',
} as const;
