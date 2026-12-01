import { useId } from 'react';

export interface SwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Texto visible junto al interruptor: es también su nombre accesible. */
  label: string;
  description?: string;
  disabled?: boolean;
}

/** Interruptor (`role="switch"`) con área táctil de 44×44 px, estado en texto y foco visible. */
export const Switch = ({ checked, onChange, label, description, disabled = false }: SwitchProps) => {
  const id = useId();
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <div className="min-w-0">
        <p id={`${id}-label`} className="text-sm font-medium text-[var(--color-text)]">
          {label}
        </p>
        {description ? <p className="text-xs text-[var(--color-text-muted)]">{description}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="flex h-11 w-14 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] disabled:opacity-50"
      >
        <span
          aria-hidden="true"
          className={`relative block h-6 w-11 rounded-full border transition-colors ${checked ? 'border-[var(--color-primary)] bg-[var(--color-primary)]' : 'border-[var(--color-border)] bg-[var(--color-surface-hover)]'}`}
        >
          <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? 'left-6' : 'left-1'}`} />
        </span>
      </button>
    </div>
  );
};
