export const USAGE_METER_TONES = {
  ok: {
    badge: 'primary',
    bar: 'bg-[var(--color-primary)]',
    text: 'text-[var(--color-primary)]',
    icon: 'CircleCheck',
  },
  warning: {
    badge: 'warning',
    bar: 'bg-[var(--color-warning)]',
    text: 'text-[var(--color-warning-text)]',
    icon: 'Info',
  },
  exceeded: {
    badge: 'danger',
    bar: 'bg-[var(--color-danger)]',
    text: 'text-[var(--color-danger-text)]',
    icon: 'TriangleAlert',
  },
} as const;
