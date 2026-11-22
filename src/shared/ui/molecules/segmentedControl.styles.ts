/** Clases de SegmentedControl (en packages/ui, R10-CP-14) y de ListRowButton (valores de tema, no texto visible). */
export {
  SEGMENT_BASE,
  SEGMENT_DISPLAY_NAME,
  SEGMENT_GROUP,
  SEGMENT_SELECTED,
  SEGMENT_UNSELECTED,
} from '@salepilot/ui/molecules/segmentedControl.styles';

export const LIST_ROW_DISPLAY_NAME = 'ListRowButton';

export const LIST_ROW_BASE =
  'group block w-full min-h-11 text-left border-l-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-primary)]';

export const LIST_ROW_ACTIVE = 'bg-[var(--color-primary-light)] border-[var(--color-primary)]';

export const LIST_ROW_IDLE = 'border-transparent hover:bg-[var(--color-surface-subtle)]';
