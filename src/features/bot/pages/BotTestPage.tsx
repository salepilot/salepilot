import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
import { useFitViewportHeight } from '@/shared/hooks';
import { Badge, BackButton, ErrorState, Icon, LinkButton, Skeleton, UnsavedChangesGuard } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useBotWorkspace } from '../model/BotWorkspaceProvider';
import type { BotFieldKey } from '../model/botFields.constants';
import { BotSimulator, type SimulatorChatSlots } from '../components/BotSimulator';
import { BotTestControls } from '../components/BotTestControls';
import { BOT_CONFIG_PATH, botConfigFieldPath } from './bots.constants';

interface BotTestPageProps {
  /** Mensajes y composer del chat real (los aporta la capa de aplicación). */
  chatSlots: SimulatorChatSlots;
}

interface WorkspaceProps extends BotTestPageProps {
  isDirty: boolean;
}

const BotTestWorkspace: React.FC<WorkspaceProps> = ({ chatSlots, isDirty }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { values, chat, clearDraft } = useBotWorkspace();
  const chatRef = useRef<HTMLDivElement>(null);
  // El chat ocupa el alto visible real; el aviso de cambios sin guardar cambia el punto de partida.
  useFitViewportHeight(chatRef, { desktopBottomGap: 32, minHeight: 400, revision: isDirty ? 1 : 0 });

  // Desde un mensaje del bot se vuelve a la ficha, a la pestaña y al campo que lo decide.
  const handleEditField = useCallback((field: BotFieldKey) => navigate(botConfigFieldPath(field)), [navigate]);

  return (
    <>
      <UnsavedChangesGuard
        isDirty={isDirty}
        showBanner={false}
        bypassPaths={[BOT_CONFIG_PATH]}
        onDiscard={clearDraft}
      />

      {isDirty && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-warning-bg)] p-3 text-[var(--color-warning-text)] sm:p-4"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <Icon name="TriangleAlert" size={18} className="mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold">{t('botTest.dirtyTitle')}</p>
              <p className="hidden text-xs sm:block">{t('botTest.dirtyBody')}</p>
            </div>
          </div>
          <LinkButton to={BOT_CONFIG_PATH} variant="outline" size="sm" className="shrink-0">
            <Icon name="Save" size={14} />
            <span className="sm:hidden">{t('botTest.backToSaveShort')}</span>
            <span className="hidden sm:inline">{t('botTest.backToSave')}</span>
          </LinkButton>
        </div>
      )}

      <div className={`${RESPONSIVE_GRID.sidebar} items-start`}>
        <aside className="scroll-thin hidden 2xl:sticky 2xl:top-4 2xl:col-span-1 2xl:block 2xl:max-h-[calc(100dvh-11rem)] 2xl:overflow-y-auto 2xl:pr-1">
          <BotTestControls config={values} chat={chat} />
        </aside>

        <div ref={chatRef} className="min-h-0 lg:col-span-4 2xl:col-span-3">
          <BotSimulator variant="screen" config={values} chat={chat} slots={chatSlots} onEditField={handleEditField} />
        </div>
      </div>
    </>
  );
};

/**
 * Pantalla de mensaje de la prueba del bot (Page-level Master-Detail): el maestro elige el caso o la
 * condición y el detalle es la conversación, con los mismos mensajes y composer del chat real.
 */
export const BotTestPage: React.FC<BotTestPageProps> = ({ chatSlots }) => {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { config, isLoading, isError, error, refetch, isDirty } = useBotWorkspace();

  // Al entrar, el foco va al título para que el lector de pantalla anuncie la pantalla de prueba.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  const workspace = useMemo(() => <BotTestWorkspace chatSlots={chatSlots} isDirty={isDirty} />, [chatSlots, isDirty]);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 pb-8">
      <div className="flex items-start gap-2">
        <BackButton fallback={BOT_CONFIG_PATH} label={t('botTest.backToConfig')} variant="ghost" size="sm" className="mt-0.5 shrink-0" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
              {t('botTest.title')}
            </h1>
            <Badge variant="info">
              <Icon name="FlaskConical" size={12} />
              {t('botTest.environment')}
            </Badge>
          </div>
          <p className="mt-1 hidden max-w-3xl text-sm text-[var(--color-text-muted)] sm:block">{t('botTest.subtitle')}</p>
        </div>
      </div>

      {isLoading ? (
        <div className={`${RESPONSIVE_GRID.sidebar} items-start`} role="status" aria-busy="true">
          <span className="sr-only">{t('common.loading')}</span>
          <Skeleton className="hidden h-[520px] w-full rounded-3xl 2xl:col-span-1 2xl:block" />
          <Skeleton className="h-[68dvh] min-h-[500px] w-full rounded-3xl lg:col-span-4 2xl:col-span-3" />
        </div>
      ) : isError || !config ? (
        <ErrorState
          error={error}
          title={t('bot.loadError')}
          message={t('bot.loadErrorDesc')}
          onRetry={() => refetch()}
        />
      ) : (
        workspace
      )}
    </div>
  );
};
