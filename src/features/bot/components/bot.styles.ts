/** Color del contador de caracteres según qué tan cerca está del límite. */
export const counterTone = (isExceeded: boolean, isNearLimit: boolean): string =>
  isExceeded
    ? 'text-[var(--color-danger-text)] font-bold'
    : isNearLimit
      ? 'text-[var(--color-warning-text)] font-semibold'
      : 'text-[var(--color-text-muted)]';
