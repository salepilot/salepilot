import React from 'react';
import { useAssistantContext } from '../model/AssistantContext';
import { AssistantPanel as PanelUI } from '@/shared/ui/commerce/organisms/AssistantPanel';
import { useStoreConfig } from '@/shared/commerce';
import { useMediaQuery } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import { useAssistantChatController } from '../hooks/useAssistantChatController';
import type { AssistantProfile } from '../model/assistantProfile';
import { AssistantChatView } from './AssistantChat';
import { AssistantChatSheet } from './AssistantChatSheet';

const DESKTOP_PANEL_QUERY = '(min-width: 768px)';

/** Panel del asesor sin lanzador flotante: la entrada vive en la cabecera. */
export const AssistantPanelConnector: React.FC = () => {
  const { t } = useTranslation();
  const { isOpen, close } = useAssistantContext();
  const { data: config } = useStoreConfig();
  const isDesktop = useMediaQuery(DESKTOP_PANEL_QUERY);
  const chat = useAssistantChatController();

  if (!config?.assistant.enabled) return null;

  const subtitle = config.businessName
    ? t('storefront.assistant.subtitle', { store: config.businessName })
    : t('storefront.assistant.subtitleNoStore');

  const displayName = config.assistant.displayName?.trim() || null;
  const logo = config.appearance.logo;
  // Un logo cuadrado funciona como avatar; un wordmark ancho se recortaría mal y se prefiere el icono.
  const logoFitsAvatar = Boolean(
    logo && logo.width > 0 && logo.height > 0 && Math.abs(logo.width / logo.height - 1) <= 0.25,
  );
  const profile: AssistantProfile = {
    name: displayName,
    welcomeMessage: config.assistant.welcomeMessage?.trim() || null,
    avatarUrl: config.assistant.avatarUrl?.trim() || (logoFitsAvatar && logo ? logo.url : null),
    avatarAlt: displayName ?? (logoFitsAvatar && logo ? logo.alt : null) ?? config.businessName,
  };

  if (!isDesktop) {
    return (
      <AssistantChatSheet
        subtitle={subtitle}
        profile={profile}
        chat={chat}
        isOpen={isOpen}
        onClose={close}
      />
    );
  }

  return (
    <PanelUI
      isOpen={isOpen}
      onClose={close}
      title={profile.name ?? undefined}
      subtitle={subtitle}
      avatarUrl={profile.avatarUrl}
      avatarAlt={profile.avatarAlt}
    >
      <AssistantChatView chat={chat} profile={profile} />
    </PanelUI>
  );
};
