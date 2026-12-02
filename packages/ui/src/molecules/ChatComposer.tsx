import React from 'react';
import { Icon } from '../atoms/Icon';
import { IconButton } from './IconButton';

const MAX_HEIGHT_PX = 150;
const HEIGHT_PROP = 'height';

export interface ChatComposerProps {
  value: string;
  onValueChange: (value: string) => void;
  /** Se llama al pulsar Enviar o Enter (Shift+Enter inserta un salto de línea). */
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  /** Nombre accesible del campo. */
  label: string;
  sendLabel: string;
  placeholder?: string | undefined;
  /** Desactiva el campo y el botón. */
  disabled?: boolean | undefined;
  /** Desactiva solo el botón (por ejemplo, mientras responde el asesor): la persona puede seguir escribiendo. */
  sendDisabled?: boolean | undefined;
  maxLength?: number | undefined;
  /** Id de un texto de ayuda (por ejemplo, cómo insertar un salto de línea). */
  describedBy?: string | undefined;
  /** Acción a la izquierda del campo, por ejemplo las respuestas rápidas. */
  leading?: React.ReactNode;
  inputRef?: React.Ref<HTMLTextAreaElement>;
  className?: string;
}

/**
 * Compositor con el patrón de WhatsApp: campo en píldora que crece con el texto y botón redondo de enviar.
 * Es controlado: quien lo usa decide qué hacer con el texto.
 */
export const ChatComposer: React.FC<ChatComposerProps> = ({
  value,
  onValueChange,
  onSubmit,
  label,
  sendLabel,
  placeholder,
  disabled,
  sendDisabled,
  maxLength,
  describedBy,
  leading,
  inputRef,
  className = '',
}) => {
  const ownRef = React.useRef<HTMLTextAreaElement | null>(null);
  const setRef = React.useCallback(
    (node: HTMLTextAreaElement | null) => {
      ownRef.current = node;
      if (typeof inputRef === 'function') inputRef(node);
      else if (inputRef) Object.assign(inputRef, { current: node });
    },
    [inputRef],
  );

  // El alto es un valor calculado: crece con el texto y vuelve a una línea al vaciarse.
  React.useLayoutEffect(() => {
    const node = ownRef.current;
    if (!node) return;
    node.style.removeProperty(HEIGHT_PROP);
    if (value) node.style.setProperty(HEIGHT_PROP, `${Math.min(node.scrollHeight, MAX_HEIGHT_PX)}px`);
  }, [value]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  };

  return (
    <form onSubmit={onSubmit} className={`flex items-end gap-2 ${className}`}>
      {leading}
      <textarea
        ref={setRef}
        rows={1}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        maxLength={maxLength}
        aria-label={label}
        aria-describedby={describedBy}
        placeholder={placeholder}
        autoComplete="off"
        className="min-h-11 max-h-40 min-w-0 flex-1 resize-none rounded-3xl border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 py-2.5 text-sm text-[var(--color-text)]"
      />
      <IconButton
        type="submit"
        icon={<Icon name="Send" size={20} />}
        variant="primary"
        disabled={!value.trim() || disabled || sendDisabled}
        aria-label={sendLabel}
        className="rounded-full"
      />
    </form>
  );
};
