import React, { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { ChatComposer, IconButton, Icon } from '@/shared/ui';
import { QuickReplies } from './QuickReplies';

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
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText('');
  };

  const handleQuickReply = (reply: string) => {
    setText(reply);
    setShowQuickReplies(false);
    textareaRef.current?.focus();
  };

  return (
    <div className="border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 sm:px-4">
      <div className="relative">
        <ChatComposer
          value={text}
          onValueChange={setText}
          onSubmit={handleSubmit}
          disabled={disabled}
          maxLength={MAX_MESSAGE_LENGTH}
          label={t('conversations.composer.label')}
          sendLabel={t('common.send')}
          placeholder={placeholder || t('conversations.composer_placeholder')}
          describedBy={NEWLINE_HINT_ID}
          inputRef={textareaRef}
          leading={
            <IconButton
              icon={<Icon name="Zap" size={18} />}
              variant="ghost"
              onClick={() => setShowQuickReplies(!showQuickReplies)}
              disabled={disabled || quickReplies?.length === 0}
              aria-expanded={showQuickReplies}
              aria-label={t('conversations.quick_replies_title')}
            />
          }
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
