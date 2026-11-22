import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, Card, EmptyState, ErrorState, Skeleton, Icon, LinkButton, ListToolbar, PageHeader, TextLink, ViewModeToggle } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useTranslation } from '@/shared/i18n';
import { useGridDensity } from '@/shared/hooks';
import { useSession } from '@/shared/session';
import { can } from '@/shared/permissions';
import type { TranslationKey } from '@/shared/i18n/types';
import { useBotConfig } from '../api/useBotConfig';
import { useBotChannels, type BotChannel } from '../api/useBotChannels';
import type { BotConfigViewModel } from '../api/mappers';
import { BOT_TABS } from '../api/bot.constants';
import { BOT_LANGUAGES, BOT_TIMEZONES, findOptionLabel } from '../model/schedule.constants';
import { BotMetricsSection } from '../components/BotMetricsSection';
import { BotStatusCard } from '../components/BotStatusCard';
import { BOT_CONFIG_PATH, CHANNELS_PATH, CHANNELS_VIEW_TOGGLE_MIN, botConfigTabPath } from './bots.constants';

const TONE_KEYS: Record<BotConfigViewModel['tone'], TranslationKey> = {
  formal: 'botOverview.toneFormal',
  cercano: 'botOverview.toneCloseBy',
  neutro: 'botOverview.toneNeutral',
};

const CHANNEL_TYPE_KEYS: Record<BotChannel['type'], TranslationKey> = {
  whatsapp: 'botOverview.channelWhatsapp',
  instagram: 'botOverview.channelInstagram',
  messenger: 'botOverview.channelMessenger',
  webchat: 'botOverview.channelWebChat',
};

const CHANNEL_STATUS: Record<BotChannel['status'], { label: TranslationKey; variant: 'success' | 'warning' | 'neutral' }> = {
  connected: { label: 'botOverview.connected', variant: 'success' },
  needs_attention: { label: 'botOverview.needsAttention', variant: 'warning' },
  // Mismo vocabulario que la tarjeta de Canales: un canal apagado está «En pausa».
  disconnected: { label: 'botOverview.paused', variant: 'neutral' },
};

const DAY_LABELS: Record<number, TranslationKey> = {
  0: 'botOverview.days.sun',
  1: 'botOverview.days.mon',
  2: 'botOverview.days.tue',
  3: 'botOverview.days.wed',
  4: 'botOverview.days.thu',
  5: 'botOverview.days.fri',
  6: 'botOverview.days.sat',
};

type ChannelSummary = 'active' | 'attention' | 'none';

const CHANNEL_SUMMARY: Record<ChannelSummary, { label: TranslationKey; variant: 'success' | 'warning' | 'neutral' }> = {
  active: { label: 'botOverview.statusActive', variant: 'success' },
  attention: { label: 'botOverview.statusNeedsAttention', variant: 'warning' },
  none: { label: 'botOverview.statusNoChannels', variant: 'neutral' },
};

/** Resumen del bot de ventas con datos reales: configuración y canales donde atiende. */
export const Bots: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const config = useBotConfig();
  const channels = useBotChannels();
  const channelsDensity = useGridDensity('botChannels');
  const { user } = useSession();
  const canManageChannels = can(user?.role, 'channels:write');
  const canEditBot = can(user?.role, 'bot:write');

  const heading = (
    <PageHeader
      title={t('botOverview.title')}
      description={t('botOverview.subtitle')}
      actions={
        <>
          <LinkButton to={BOT_CONFIG_PATH} variant="primary" className="w-full sm:w-auto">
            <Icon name="Settings2" size={16} /> <span>{t('botOverview.configure')}</span>
          </LinkButton>
        </>
      }
    />
  );


  // Estado y métricas tienen su propia consulta. Se montan en los tres casos (cargando, error y listo), en
  // la misma posición del árbol, para que pidan sus datos en paralelo con la configuración y no después.
  const loadError = config.error ?? channels.error;
  const isLoadingBase = config.isLoading || channels.isLoading;

  if (isLoadingBase) {
    // Misma estructura que la pantalla cargada: identidad y estado, métricas, traspaso y horario, canales.
    return (
      <div className="space-y-6 pb-20">
        {heading}
        {/* Un solo anuncio de carga para toda la pantalla; los esqueletos son decorativos. */}
        <div role="status" aria-busy="true">
          <span className="sr-only">{t('common.loading')}</span>
        </div>
        <div className={RESPONSIVE_GRID.form}>
          <div key="identity-loading" aria-hidden="true">
            <Skeleton className="h-40 w-full rounded-2xl" />
          </div>
          <BotStatusCard canEdit={canEditBot} />
        </div>
        <BotMetricsSection />
        <div key="rest-loading" aria-hidden="true" className="space-y-6">
          <div className={RESPONSIVE_GRID.form}>
            <Skeleton className="h-32 w-full rounded-2xl" />
            <Skeleton className="h-32 w-full rounded-2xl" />
          </div>
          <div className={RESPONSIVE_GRID.entity}>
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-20 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !config.data) {
    return (
      <div className="space-y-6 pb-20">
        {heading}
        <div className={RESPONSIVE_GRID.form}>
          <ErrorState
            title={t('botOverview.loadError')}
            message={t('botOverview.loadErrorMessage')}
            error={loadError}
            onRetry={() => {
              void config.refetch();
              void channels.refetch();
            }}
          />
          <BotStatusCard canEdit={canEditBot} />
        </div>
        <BotMetricsSection />
      </div>
    );
  }


  const bot = config.data;
  const optionText = (options: typeof BOT_LANGUAGES, value: string) => {
    const label = findOptionLabel(options, value);
    return label ? t(label) : value;
  };
  const channelList = channels.data ?? [];
  const channelSummary: ChannelSummary = channelList.some((channel) => channel.status === 'connected')
    ? 'active'
    : channelList.some((channel) => channel.status === 'needs_attention')
      ? 'attention'
      : 'none';
  const summaryBadge = CHANNEL_SUMMARY[channelSummary];
  const scheduleSummaryFor = (schedule: typeof bot.businessHours.schedule) =>
    [...schedule]
      .sort((left, right) => left.dayOfWeek - right.dayOfWeek)
      .flatMap((interval) => {
        const dayLabel = DAY_LABELS[interval.dayOfWeek];
        if (!dayLabel) return [];
        return [
          t('botOverview.scheduleInterval', {
            day: t(dayLabel),
            start: interval.startTime,
            end: interval.endTime,
          }),
        ];
      })
      .join(t('botOverview.scheduleSeparator'));
  const scheduleSummary = scheduleSummaryFor(bot.businessHours.schedule);
  const handoffScheduleSummary = scheduleSummaryFor(bot.handoffHours.schedule);

  return (
    <div className="space-y-6 pb-20">
      {heading}

      <div className={RESPONSIVE_GRID.form}>
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <div aria-hidden="true" className="w-10 h-10 rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)] flex items-center justify-center shrink-0">
                <Icon name="Bot" size={20} />
              </div>
              <div className="min-w-0">
                <h2 className="font-bold text-base text-[var(--color-text)] truncate">{bot.botName}</h2>
                <p className="text-xs text-[var(--color-text-muted)]">
                  {t('botOverview.toneAndLanguage', { tone: t(TONE_KEYS[bot.tone]), language: optionText(BOT_LANGUAGES, bot.language) })}
                </p>
              </div>
            </div>
            <TextLink to={botConfigTabPath(BOT_TABS.identity)} standalone trailingIcon="ArrowRight" className="text-sm" aria-label={t('botOverview.changeOf', { section: bot.botName })}>
              {t('botOverview.change')}
            </TextLink>
          </div>
          <blockquote className="flex gap-2 text-sm text-[var(--color-text)] bg-[var(--color-surface-subtle)] p-3 rounded-xl">
            <Icon name="MessageSquareQuote" size={16} className="shrink-0 mt-0.5 text-[var(--color-text-muted)]" />
            <span>{bot.welcomeMessage}</span>
          </blockquote>
        </Card>

        <BotStatusCard canEdit={canEditBot} />
      </div>

      <BotMetricsSection />

      <div className={RESPONSIVE_GRID.form}>
        <Card className="p-5 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-bold text-sm text-[var(--color-text)]">
              <Icon name="Headset" size={16} /> {t('botOverview.handoffTitle')}
            </h2>
            <TextLink to={botConfigTabPath(BOT_TABS.handoff)} standalone trailingIcon="ArrowRight" className="text-sm" aria-label={t('botOverview.changeOf', { section: t('botOverview.handoffTitle') })}>
              {t('botOverview.change')}
            </TextLink>
          </div>
          <Badge variant={bot.autoHandoffEnabled ? 'success' : 'neutral'}>
            {bot.autoHandoffEnabled ? t('botOverview.enabled') : t('botOverview.disabled')}
          </Badge>
          {bot.autoHandoffEnabled && (
            <p className="text-sm text-[var(--color-text-muted)]">
              {t('botOverview.handoffDetail', { attempts: bot.maxUnansweredMessages, triggers: bot.handoffTriggers.length })}
            </p>
          )}
          {bot.autoHandoffEnabled &&
            (bot.handoffHours.enabled ? (
              <p className="text-sm text-[var(--color-text-muted)]">
                {handoffScheduleSummary
                  ? t('botOverview.handoffSchedule', { hours: handoffScheduleSummary })
                  : t('botOverview.scheduleEmpty')}
              </p>
            ) : (
              <p className="text-sm text-[var(--color-text-muted)]">{t('botOverview.handoffAlways')}</p>
            ))}
        </Card>

        <Card className="p-5 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-bold text-sm text-[var(--color-text)]">
              <Icon name="Clock" size={16} /> {t('botOverview.hoursTitle')}
            </h2>
            <TextLink to={botConfigTabPath(BOT_TABS.rules)} standalone trailingIcon="ArrowRight" className="text-sm" aria-label={t('botOverview.changeOf', { section: t('botOverview.hoursTitle') })}>
              {t('botOverview.change')}
            </TextLink>
          </div>
          <Badge variant={bot.businessHours.enabled ? 'success' : 'neutral'}>
            {bot.businessHours.enabled ? t('botOverview.enabled') : t('botOverview.disabled')}
          </Badge>
          {bot.businessHours.enabled && (
            <div className="space-y-1">
              <p className="text-sm text-[var(--color-text-muted)]">{t('botOverview.timezone', { zone: optionText(BOT_TIMEZONES, bot.businessHours.timezone) })}</p>
              <p className="text-sm text-[var(--color-text-muted)]">
                {scheduleSummary ? t('botOverview.schedule', { hours: scheduleSummary }) : t('botOverview.scheduleEmpty')}
              </p>
            </div>
          )}
        </Card>
      </div>

      <section aria-labelledby="bot-channels" className="space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <h2 id="bot-channels" className="font-bold text-base text-[var(--color-text)]">
              {t('botOverview.channelsTitle')}
            </h2>
            <Badge variant={summaryBadge.variant}>{t(summaryBadge.label)}</Badge>
          </div>
          {canManageChannels && (
            <TextLink to={CHANNELS_PATH} standalone className="text-sm">
              {t('botOverview.manageChannels')}
            </TextLink>
          )}
        </div>

        {channelList.length === 0 ? (
          <EmptyState
            title={t('botOverview.noChannelsTitle')}
            description={t('botOverview.noChannelsDescription')}
            actionLabel={t('botOverview.connectChannel')}
            actionIcon={<Icon name="Plug" size={14} />}
            onAction={() => navigate(CHANNELS_PATH)}
          />
        ) : (
          <>
            {channelList.length >= CHANNELS_VIEW_TOGGLE_MIN && (
              <ListToolbar summary={t(channelList.length === 1 ? 'botOverview.channelsShowing_one' : 'botOverview.channelsShowing_other', { count: channelList.length })}>
                <ViewModeToggle density={channelsDensity} />
              </ListToolbar>
            )}
            <ul className={channelsDensity.gridClass(RESPONSIVE_GRID.entity)}>
              {channelList.map((channel) => {
                const status = CHANNEL_STATUS[channel.status];
                return (
                  <li key={channel.id}>
                    <Card className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-[var(--color-text)] truncate">{channel.name}</p>
                        <p className="text-xs text-[var(--color-text-muted)]">{t(CHANNEL_TYPE_KEYS[channel.type])}</p>
                      </div>
                      <Badge variant={status.variant}>{t(status.label)}</Badge>
                    </Card>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    </div>
  );
};
