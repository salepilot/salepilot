import React, { useState, useRef } from 'react';
import { useTranslation } from '@/shared/i18n';
import { IconButton, Icon } from '@/shared/ui';
import { QuickReplies } from './QuickReplies';
import { HEIGHT_PROP } from './conversations.styles';

/** Máximo de caracteres de un mensaje de texto en WhatsApp. */
const MAX_MESSAGE_LENGTH = 4096;
/** Identificador de la ayuda de saltos de línea (no es texto visible). */
const NEWLINE_HINT_ID = 'composer-newline-hint';

interface ComposerProps {
  onSend: (text: string) => void;
  disabled?: boolean;
  placeholder?: string | undefined;
  /** Respuestas rápidas propias (el simulador del bot ofrece las configuradas). */
  quickReplies?: readonly string[];
}

export const Composer: React.FC<ComposerProps> = ({ onSend, disabled, placeholder, quickReplies }) => {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText('');
    textareaRef.current?.style.removeProperty(HEIGHT_PROP);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(event.target.value);
    // Crece con el contenido hasta un máximo (valor calculado, no estilo fijo).
    const target = event.target;
    target.style.removeProperty(HEIGHT_PROP);
    target.style.height = `${Math.min(target.scrollHeight, 150)}px`;
  };

  const handleQuickReply = (reply: string) => {
    setText(reply);
    setShowQuickReplies(false);
    textareaRef.current?.focus();
  };

  return (
    <div className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 sm:px-4">
      <div className="relative flex items-end gap-2">
        <IconButton
          icon={<Icon name="Zap" size={18} />}
          variant="ghost"
          onClick={() => setShowQuickReplies(!showQuickReplies)}
          disabled={disabled || quickReplies?.length === 0}
          aria-expanded={showQuickReplies}
          aria-label={t('conversations.quick_replies_title')}
        />

        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          maxLength={MAX_MESSAGE_LENGTH}
          aria-label={t('conversations.composer.label')}
          placeholder={placeholder || t('conversations.composer_placeholder')}
          aria-describedby={NEWLINE_HINT_ID}
          className="min-h-11 max-h-40 flex-1 resize-none rounded-3xl border border-[var(--color-border-strong)] bg-[var(--color-surface-subtle)] px-4 py-2.5 text-sm text-[var(--color-text)]"
        />

        <IconButton
          icon={<Icon name="Send" size={20} />}
          variant="primary"
          onClick={handleSend}
          disabled={!text.trim() || disabled}
          aria-label={t('common.send')}
          className="rounded-full"
        />

        {showQuickReplies && (
          <div className="absolute bottom-full left-0 mb-2 w-full max-w-sm z-50">
            <QuickReplies replies={quickReplies} onSelect={handleQuickReply} onClose={() => setShowQuickReplies(false)} />
          </div>
        )}
      </div>

      <p id={NEWLINE_HINT_ID} className="sr-only">{t('conversations.newline_hint')}</p>
    </div>
  );
};
