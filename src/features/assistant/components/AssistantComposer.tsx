import React from 'react';
import { useInRouterContext } from 'react-router-dom';
import { Button, Icon, Input, TextLink } from '@/shared/ui';
import { storePath } from '@/shared/navigation';
import { useTranslation } from '@/shared/i18n';

const PRIVACY_POLICY_KEY = 'privacy';

interface AssistantComposerProps {
  input: string;
  onInputChange: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  onHandoff: (text: string) => void;
  isStreaming: boolean;
  handoffRequested: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

/** Acciones de la conversación: traspaso, envío y aviso de IA/privacidad. Queda fuera del scroll. */
export const AssistantComposer: React.FC<AssistantComposerProps> = ({
  input,
  onInputChange,
  onSubmit,
  onHandoff,
  isStreaming,
  handoffRequested,
  inputRef,
}) => {
  const { t } = useTranslation();
  const inRouter = useInRouterContext();
  const privacyHref = storePath.policy(PRIVACY_POLICY_KEY);

  return (
    <div className="shrink-0">
      <div className="px-4 pt-2">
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

      <form onSubmit={onSubmit} className="p-4 pt-2 border-t border-[var(--color-border)] flex gap-2 items-end">
        <Input
          ref={inputRef}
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

      <p className="px-4 pb-3 text-[11px] leading-snug text-[var(--color-text-muted)]">
        {t('storefront.assistant.aiDisclosure')}{' '}
        {inRouter ? (
          <TextLink to={privacyHref} standalone className="text-[11px]">
            {t('storefront.assistant.privacy')}
          </TextLink>
        ) : (
          <TextLink href={privacyHref} standalone className="text-[11px]">
            {t('storefront.assistant.privacy')}
          </TextLink>
        )}
      </p>
    </div>
  );
};
