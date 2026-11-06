import React from 'react';
import { Avatar, Icon } from '@/shared/ui';
import { Sheet } from '@/shared/ui/organisms/Sheet';
import { useTranslation } from '@/shared/i18n';
import type { AssistantChatController } from '../hooks/useAssistantChatController';
import type { AssistantProfile } from '../model/assistantProfile';
import { AssistantComposer } from './AssistantComposer';
import { AssistantLog } from './AssistantLog';

interface AssistantChatSheetProps {
  subtitle: string;
  profile: AssistantProfile;
  chat: AssistantChatController;
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Hoja móvil del asesor. Usa el `Sheet` del Design System: diálogo nativo, fondo modal, foco
 * atrapado y cierre con Escape o toque fuera; el compositor queda fijo al pie.
 */
export const AssistantChatSheet: React.FC<AssistantChatSheetProps> = ({
  subtitle,
  profile,
  chat,
  isOpen,
  onClose,
}) => {
  const { t } = useTranslation();

  const title = (
    <div className="flex items-center gap-3">
      {profile.avatarUrl ? (
        <Avatar src={profile.avatarUrl} alt={profile.avatarAlt} name={profile.name ?? ''} size="sm" imageFit="contain" />
      ) : (
        <div
          className="w-8 h-8 shrink-0 rounded-full bg-[var(--color-primary-light)] text-[var(--color-primary)] flex items-center justify-center"
          aria-hidden="true"
        >
          <Icon name="Bot" size={18} />
        </div>
      )}
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[var(--color-text)] truncate">
          {profile.name ?? t('storefront.assistant.title')}
        </p>
        <p className="text-xs font-normal text-[var(--color-text-muted)] truncate">{subtitle}</p>
      </div>
    </div>
  );

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      position="right"
      title={title}
      footer={
        <AssistantComposer
          input={chat.input}
          onInputChange={(value) => chat.setInput(value)}
          onSubmit={chat.submit}
          onHandoff={chat.requestHandoff}
          isStreaming={chat.isStreaming}
          handoffRequested={chat.handoffRequested}
          inputRef={chat.inputRef}
        />
      }
    >
      <div className="-m-5 min-h-full bg-[var(--color-surface-subtle)] p-5">
        <AssistantLog
          messages={chat.messages}
          isStreaming={chat.isStreaming}
          error={chat.error}
          retry={chat.retry}
          product={chat.product}
          cart={chat.cart}
          profile={profile}
          showWelcome={chat.showWelcome}
          onSend={chat.sendQuickReply}
          onStarter={chat.sendStarter}
          scrollable={false}
        />
      </div>
    </Sheet>
  );
};
