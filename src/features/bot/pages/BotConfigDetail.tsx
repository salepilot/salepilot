import React, { useCallback, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BOT_LIST_PATH, EDIT_ROLES } from '../api/bot.constants';
import { BotConfigForm } from '../components/BotConfigForm';
import { useBotWorkspace } from '../model/BotWorkspaceProvider';
import { BOT_FOCUS_PARAM, isBotFieldKey } from '../model/botFields.constants';
import { toFormValues } from '../model/formValues';
import { useSession } from '@/shared/session';
import { BackButton, Button, ErrorState, Icon, Skeleton } from '@/shared/ui';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { useTranslation } from '@/shared/i18n';
import { BOT_TEST_PATH } from './bots.constants';

/**
 * Ficha de configuración del bot (Page-level Master-Detail). La prueba de la conversación vive en su
 * propia pantalla (`BOT_TEST_PATH`) y usa los mismos mensajes del chat real.
 */
export const BotConfigDetail: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useSession();
  const { config, isLoading, isError, error, refetch, values, savedValues, isDirty, setDraft, markSaved, clearDraft } =
    useBotWorkspace();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const hasFocusedHeading = useRef(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const focusParam = searchParams.get(BOT_FOCUS_PARAM);
  const focusField = focusParam && isBotFieldKey(focusParam) ? focusParam : null;
  // La prueba usa el simulador con IA, limitado a owner/admin; agent y viewer solo consultan.
  const canTest = EDIT_ROLES.some((role) => role === user?.role);

  // Un parámetro inválido se retira; uno válido permanece hasta que el formulario enfoca el campo.
  useEffect(() => {
    if (!focusParam || isBotFieldKey(focusParam)) return;
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      next.delete(BOT_FOCUS_PARAM);
      return next;
    }, { replace: true });
  }, [focusParam, setSearchParams]);

  const handleFocusHandled = useCallback(() => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      next.delete(BOT_FOCUS_PARAM);
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  useEffect(() => {
    if (!config || hasFocusedHeading.current) return;
    hasFocusedHeading.current = true;
    // Al volver de la prueba el foco va al campo que se pidió, no al título.
    if (!focusField) headingRef.current?.focus({ preventScroll: true });
  }, [config, focusField]);

  const heading = (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <BackButton fallback={BOT_LIST_PATH} label={t('bot.backToBots')} variant="ghost" size="sm" className="mb-1" />
        <h1 ref={headingRef} tabIndex={-1} className="flex items-center gap-2.5 text-2xl font-bold text-[var(--color-text)] outline-none">
          <span>{t('bot.detailTitle')}</span>
        </h1>
        <p className="text-xs text-[var(--color-text-muted)]">{t('bot.detailSubtitle')}</p>
      </div>
      {canTest && (
        <Button variant="primary" onClick={() => navigate(BOT_TEST_PATH)} className="w-full sm:w-auto">
          <Icon name="Play" size={16} />
          <span>{t('bot.testBot')}</span>
        </Button>
      )}
    </div>
  );

  if (isLoading) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.detail} space-y-6 pb-20`} role="status" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        {heading}
        <Skeleton className="h-[500px] w-full rounded-2xl" />
      </div>
    );
  }

  if (isError || !config) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.detail} space-y-6 pb-20`}>
        {heading}
        <ErrorState error={error} title={t('bot.loadError')} message={t('bot.loadErrorDesc')} onRetry={() => refetch()} />
      </div>
    );
  }

  return (
    <div className={`${PAGE_WIDTH_CLASSES.detail} space-y-6 pb-24`}>
      {heading}

      <div className="flex items-start gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-primary-light)] px-4 py-3">
        <Icon name="FlaskConical" size={18} className="mt-0.5 shrink-0 text-[var(--color-primary)]" />
        <p className="min-w-0 text-xs text-[var(--color-text)]">{t('bot.testBotHint')}</p>
      </div>

      <BotConfigForm
        initialConfig={config}
        initialValues={values}
        savedValues={savedValues ?? toFormValues(config)}
        isDirtyOverride={isDirty}
        userRole={user?.role}
        onDraftChange={setDraft}
        onSaveSuccess={markSaved}
        onDiscardDraft={clearDraft}
        focusField={focusField}
        onFocusHandled={handleFocusHandled}
      />
    </div>
  );
};
