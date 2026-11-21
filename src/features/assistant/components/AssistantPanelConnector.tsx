import React from 'react';
import { analytics } from '@/shared/analytics';
import { ASSISTANT_ANALYTICS_SOURCE, STORE_EVENTS } from '@/shared/analytics/events.constants';
import { AssistantLauncher as LauncherUI } from '@/shared/ui/commerce/organisms/AssistantLauncher';
import { useAssistantContext } from '../model/AssistantContext';
import { AssistantPanel as PanelUI } from '@/shared/ui/commerce/organisms/AssistantPanel';
import { useStoreConfig } from '@/shared/commerce';
import { useMediaQuery } from '@/shared/hooks';
import { MD_MEDIA_QUERY } from '@/shared/ui/responsive.constants';
import { useTranslation } from '@/shared/i18n';
import { useAssistantChatController } from '../hooks/useAssistantChatController';
import type { AssistantProfile } from '../model/assistantProfile';
import { AssistantChatView } from './AssistantChat';
import { AssistantChatSheet } from './AssistantChatSheet';

const DESKTOP_PANEL_QUERY = MD_MEDIA_QUERY;

/** Botón flotante y panel del asesor (hoja en móvil, panel en escritorio). La cabecera es un acceso secundario. */
export const AssistantPanelConnector: React.FC = () => {
  const { t } = useTranslation();
  const { isOpen, close, toggle } = useAssistantContext();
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
    chatStyle: config.assistant.chatStyle ?? 'classic',
  };

  const handleToggle = () => {
    if (!isOpen)
      analytics.track(STORE_EVENTS.assistantOpen, {
        source: ASSISTANT_ANALYTICS_SOURCE.launcher,
      });
    toggle();
  };
  const launcher = <LauncherUI isOpen={isOpen} onClick={handleToggle} avatarUrl={profile.avatarUrl} />;

  if (!isDesktop) {
    return (
      <>
        {launcher}
        <AssistantChatSheet subtitle={subtitle} profile={profile} chat={chat} isOpen={isOpen} onClose={close} />
      </>
    );
  }

  return (
    <>
      {launcher}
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
    </>
  );
};
