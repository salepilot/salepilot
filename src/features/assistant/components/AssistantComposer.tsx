import React from 'react';
import { Button, ChatComposer, Icon, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';

interface AssistantComposerProps {
  input: string;
  onInputChange: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  onHandoff: (text: string) => void;
  isStreaming: boolean;
  handoffRequested: boolean;
  inputRef: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  /** `modern`: compositor en píldora con botón redondo, como las apps de mensajería. */
  chatStyle?: 'classic' | 'modern';
}

/** Acciones de la conversación: traspaso y envío. Queda fuera del scroll. */
export const AssistantComposer: React.FC<AssistantComposerProps> = ({
  input,
  onInputChange,
  onSubmit,
  onHandoff,
  isStreaming,
  handoffRequested,
  inputRef,
  chatStyle = 'classic',
}) => {
  const { t } = useTranslation();
  const setInputRef = React.useCallback(
    (node: HTMLInputElement | HTMLTextAreaElement | null) => {
      inputRef.current = node;
    },
    [inputRef],
  );
  const isModern = chatStyle === 'modern';

  return (
    <div className="shrink-0">
      <div className={isModern ? 'px-3 pt-2' : 'px-4 pt-2'}>
        <Button
          variant="ghost"
          size="sm"
          disabled={isStreaming || handoffRequested}
          onClick={() => onHandoff(t('storefront.assistant.handoffRequest'))}
        >
          <Icon name="UserRound" size={14} />
          {handoffRequested
            ? t('storefront.assistant.handoffRequested')
            : t('storefront.assistant.talkToHuman')}
        </Button>
      </div>

      {isModern ? (
        <ChatComposer
          value={input}
          onValueChange={onInputChange}
          onSubmit={onSubmit}
          sendDisabled={isStreaming}
          label={t('storefront.assistant.inputLabel')}
          sendLabel={t('storefront.assistant.send')}
          placeholder={t('storefront.assistant.inputPlaceholder')}
          inputRef={setInputRef}
          className="px-3 pb-2 pt-2"
        />
      ) : (
      <form onSubmit={onSubmit} className="flex items-end gap-2 p-4 pt-2">
        <Input
          ref={setInputRef}
          aria-label={t('storefront.assistant.inputLabel')}
          value={input}
          onChange={(event) => onInputChange(event.target.value)}
          placeholder={t('storefront.assistant.inputPlaceholder')}
          autoComplete="off"
        />
        <Button type="submit" disabled={isStreaming || !input.trim()} className="shrink-0">
          <Icon name="Send" size={16} />
          <span>{t('storefront.assistant.send')}</span>
        </Button>
      </form>
      )}

      <p className={`text-xs text-[var(--color-text-muted)] ${isModern ? 'px-4 pb-2' : 'px-4 pb-3'}`}>
        {t('storefront.assistant.privacyNotice')}
      </p>
    </div>
  );
};
