import { Icon } from '@salepilot/ui';

/** Confirmación de éxito anunciada a lectores de pantalla; sin mensaje, queda solo el anuncio vacío. */
export const SuccessNotice = ({ message }: { message: string | null }) => (
  <p
    role="status"
    aria-live="polite"
    className={message ? 'flex items-start gap-2 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]' : 'sr-only'}
  >
    {message ? <Icon name="CircleCheck" size="sm" className="mt-0.5 shrink-0" /> : null}
    {message}
  </p>
);

/** Bloque de conflicto de versión (409): explica y ofrece volver a cargar. */
export const WarningBlock = ({ title, body, children }: { title: string; body?: string; children?: React.ReactNode }) => (
  <div role="alert" className="flex flex-col gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
    <p className="font-semibold">{title}</p>
    {body ? <p>{body}</p> : null}
    {children}
  </div>
);
