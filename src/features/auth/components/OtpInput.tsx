import { forwardRef, useRef } from 'react';
import type { ChangeEvent, ClipboardEvent, KeyboardEvent } from 'react';

import { CLIPBOARD_TEXT_FORMAT } from '../model/auth.constants';

export const OTP_LENGTH = 6;
const NON_DIGITS = /\D/g;
const FIRST_FIELD = 0;
const LAST_FIELD = OTP_LENGTH - 1;

interface OtpInputProps {
  /** Dígitos escritos hasta ahora (0 a 6). */
  value: string;
  onChange: (value: string) => void;
  /** Se llama una sola vez cuando se completan los 6 dígitos (escritos o pegados). */
  onComplete: (value: string) => void;
  groupLabel: string;
  digitLabel: (position: number) => string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string | undefined;
}

/** Seis casillas numéricas: acepta pegar los 6 dígitos, autocompletado del SO y navegación con teclado. */
export const OtpInput = forwardRef<HTMLDivElement, OtpInputProps>(({ value, onChange, onComplete, groupLabel, digitLabel, disabled = false, invalid = false, describedBy }, ref) => {
  const fieldRefs = useRef<Array<HTMLInputElement | null>>([]);

  const focusField = (index: number) => {
    fieldRefs.current[Math.min(Math.max(index, FIRST_FIELD), LAST_FIELD)]?.focus();
  };

  const commit = (digits: string, nextFocus: number) => {
    onChange(digits);
    if (digits.length === OTP_LENGTH) {
      onComplete(digits);
    } else {
      focusField(nextFocus);
    }
  };

  const handleChange = (index: number, event: ChangeEvent<HTMLInputElement>) => {
    const typed = event.target.value.replace(NON_DIGITS, '');
    if (typed === '') {
      // Borrar una casilla recorta el valor desde esa posición.
      onChange(value.slice(0, index));
      return;
    }
    // Un autocompletado puede entregar varios dígitos a la vez; se reparten desde esta casilla.
    const next = (value.slice(0, index) + typed).slice(0, OTP_LENGTH);
    commit(next, next.length);
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !value[index] && index > FIRST_FIELD) {
      event.preventDefault();
      onChange(value.slice(0, index - 1));
      focusField(index - 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusField(index - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusField(index + 1);
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData(CLIPBOARD_TEXT_FORMAT).replace(NON_DIGITS, '').slice(0, OTP_LENGTH);
    if (pasted !== '') commit(pasted, pasted.length);
  };

  return (
    <div ref={ref} role="group" aria-label={groupLabel} className="flex justify-center gap-2">
      {Array.from({ length: OTP_LENGTH }, (_, index) => (
        <input
          key={index}
          ref={(element) => {
            fieldRefs.current[index] = element;
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={index === FIRST_FIELD ? 'one-time-code' : 'off'}
          maxLength={index === FIRST_FIELD ? OTP_LENGTH : 1}
          aria-label={digitLabel(index + 1)}
          aria-invalid={invalid ? true : undefined}
          aria-describedby={describedBy}
          disabled={disabled}
          value={value[index] ?? ''}
          onChange={(event) => handleChange(index, event)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={handlePaste}
          onFocus={(event) => event.target.select()}
          className={`h-12 w-full min-w-0 max-w-11 flex-1 rounded-xl border bg-[var(--color-surface)] text-center text-xl font-semibold text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 disabled:opacity-50 ${
            invalid
              ? 'border-[var(--color-danger)] focus-visible:ring-[var(--color-danger)]'
              : 'border-[var(--color-border)] focus-visible:ring-[var(--color-primary)]'
          }`}
        />
      ))}
    </div>
  );
});
