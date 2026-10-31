import React, { useEffect, useRef } from 'react';
import { Badge, Button, Chip, Icon, IconButton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useDragScroll } from '@/shared/hooks';
import type { BotConfigFormValues } from '../model/validation';
import type { SimulatorChat, SimulatorMessage } from '../model/useSimulatorChat';
import { BOT_FIELD_LABEL, type BotFieldKey } from '../model/botFields.constants';
import { SIMULATOR_SCENARIOS } from '../model/simulatorScenarios';
import { SOURCES_LIST_OPTIONS, SOURCES_LOCALE } from '../api/bot.constants';

const listFormat = new Intl.ListFormat(SOURCES_LOCALE, SOURCES_LIST_OPTIONS);

/** Piezas del chat real de Conversaciones; la capa de aplicación las inyecta (una feature no importa de otra). */
export interface SimulatorChatSlots {
  renderMessage: (message: SimulatorMessage) => React.ReactNode;
  renderComposer: (props: { onSend: (text: string) => void; disabled: boolean; quickReplies: string[] }) => React.ReactNode;
}

interface BotSimulatorProps {
  config: BotConfigFormValues;
  chat: SimulatorChat;
  slots: SimulatorChatSlots;
  /** Salta al campo del formulario que decide ese mensaje, sin recargar la página. */
  onEditField?: (field: BotFieldKey) => void;
  /** `card` es la tarjeta embebida; `screen` ocupa el alto completo de la pantalla de prueba. */
  variant?: 'card' | 'screen';
}

const CONTAINER_CLASSES: Record<NonNullable<BotSimulatorProps['variant']>, string> = {
  card: 'h-[75dvh] max-h-[640px] min-h-96',
  screen: 'h-full min-h-0',
};

/**
 * Copia del chat de Conversaciones para probar el bot con la configuración vigente. Cada ajuste (bienvenida,
 * fuera de horario, traspaso, políticas, respuestas rápidas, límites) cambia lo que el bot responde aquí.
 */
export const BotSimulator: React.FC<BotSimulatorProps> = ({
  config,
  chat,
  slots,
  onEditField,
  variant = 'card',
}) => {
  const { t } = useTranslation();
  const logRef = useRef<HTMLDivElement>(null);
  const didMount = useRef(false);
  const scenarioScroll = useDragScroll();
  const botName = config.botName.trim() || t('botForm.simulator.botFallbackName');
  const lastMessageId = chat.messages[chat.messages.length - 1]?.id;
  const hasCustomerMessages = chat.messages.some((message) => message.author === 'customer');

  const renderEditLink = (message: SimulatorMessage) => {
    const field = message.field;
    if (!field || !onEditField) return null;
    return (
      <div className="-mt-2 mb-3 flex justify-end">
        <Button variant="ghost" size="sm" onClick={() => onEditField(field)}>
          <Icon name="Pencil" size={12} />
          {t('botForm.simulator.editField', { field: t(BOT_FIELD_LABEL[field]) })}
        </Button>
      </div>
    );
  };

  useEffect(() => {
    // La primera vez se lee desde el principio (solo el saludo); al volver con historial, al final.
    if (logRef.current && (didMount.current || hasCustomerMessages || chat.isTyping)) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
    didMount.current = true;
  }, [lastMessageId, chat.isTyping, hasCustomerMessages]);

  return (
    <section
      aria-label={t('botForm.simulator.title')}
      className={`flex max-w-full flex-col overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] ${CONTAINER_CLASSES[variant]}`}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-surface)] p-4">
        <div className="flex min-w-0 items-center gap-3">
          <div
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-primary-light)] text-[var(--color-primary)]"
          >
            <Icon name="Bot" size={22} />
          </div>
          <div className="min-w-0">
            <h2 className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-[var(--color-text)]">
              <span className="break-words">{botName}</span>
              {variant === 'screen' && (
                <Badge variant="info" size="sm">
                  {t('botTest.chatBadge')}
                </Badge>
              )}
            </h2>
            <p className={`text-xs text-[var(--color-text-muted)] ${variant === 'screen' ? 'hidden sm:block' : ''}`}>
              {t('botForm.simulator.meta', { tone: t(`botForm.simulator.toneLabels.${config.tone}`), discount: config.maxDiscountPercentage })}
            </p>
          </div>
        </div>
        <IconButton
          variant="outline"
          onClick={chat.reset}
          className="shrink-0"
          aria-label={t('botForm.simulator.resetAria')}
          title={t('botForm.simulator.resetAria')}
        >
          <Icon name="RotateCcw" size={16} />
        </IconButton>
      </div>

      <p className="flex shrink-0 items-center gap-2 bg-[var(--color-primary-light)] px-4 py-2 text-xs text-[var(--color-text)]">
        <Icon name="Sparkles" size={14} className="shrink-0 text-[var(--color-primary)]" />
        <span className={variant === 'screen' ? 'sm:hidden' : 'hidden'}>{t('botForm.simulator.noticeShort')}</span>
        <span className={variant === 'screen' ? 'hidden sm:inline' : ''}>{t('botForm.simulator.notice')}</span>
      </p>

      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-label={t('botForm.simulator.logLabel')}
        className="scroll-thin flex flex-1 flex-col overflow-y-auto bg-[var(--color-surface-subtle)] p-4"
      >
        <div className="mt-auto flex flex-col">
          {variant === 'screen' && (
            <div role="separator" className="my-4 hidden items-center gap-3 sm:flex">
              <span aria-hidden="true" className="h-px flex-1 bg-[var(--color-border)]" />
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                {t('botTest.sessionStart')}
              </span>
              <span aria-hidden="true" className="h-px flex-1 bg-[var(--color-border)]" />
            </div>
          )}
          {chat.messages.map((message) => (
            <React.Fragment key={message.id}>
              {slots.renderMessage(message)}
              {renderEditLink(message)}
              {message.sources.length > 0 && (
                <p className="-mt-2 mb-4 flex justify-end px-1 text-right text-[11px] text-[var(--color-text-muted)]">
                  {t('botForm.simulator.aiSources', { sources: listFormat.format(message.sources) })}
                </p>
              )}
            </React.Fragment>
          ))}
          {chat.isTyping && (
            <p role="status" className="flex items-center gap-2 pb-2 pl-2 text-xs text-[var(--color-text-muted)]">
              <Icon name="Bot" size={14} />
              <span>{t('botForm.simulator.typing', { name: botName })}</span>
            </p>
          )}
        </div>
      </div>

      {chat.error && (
        <div className="flex shrink-0 items-start gap-2 bg-[var(--color-warning-bg)] px-4 py-2 text-xs text-[var(--color-warning-text)]">
          <Icon name="TriangleAlert" size={14} className="mt-0.5 shrink-0" />
          <p role="alert" className="min-w-0 flex-1 break-words">{chat.error}</p>
          <Button variant="outline" size="sm" onClick={chat.retry} disabled={chat.isTyping}>
            <Icon name="RefreshCw" size={14} />
            <span>{t('botForm.simulator.retry')}</span>
          </Button>
        </div>
      )}

      {chat.useAi && (
        <p className="flex shrink-0 items-center gap-2 bg-[var(--color-info-bg)] px-4 py-2 text-xs text-[var(--color-info-text)]">
          <Icon name="WandSparkles" size={14} className="shrink-0" />
          <span>{t('botForm.simulator.aiNotice')}</span>
        </p>
      )}

      <div className={`shrink-0 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-3 pb-1 pt-2 ${variant === 'screen' ? '2xl:hidden' : ''}`}>
        <p className="hidden px-1 pb-1 text-xs font-bold text-[var(--color-text-muted)] sm:block">{t('botForm.simulator.scenariosLabel')}</p>
        <div
          role="group"
          aria-label={t('botForm.simulator.scenariosLabel')}
          {...scenarioScroll}
          className="scrollbar-hide flex cursor-grab select-none items-center gap-1.5 overflow-x-auto overscroll-x-contain pb-1"
        >
          <Chip icon="Moon" pressed={chat.outsideHours} onClick={() => chat.setOutsideHours(!chat.outsideHours)}>
            {t('botForm.simulator.outsideHoursToggle')}
          </Chip>
          {config.handoffHours.enabled && (
            <Chip
              icon="Users"
              pressed={chat.outsideHandoffHours}
              onClick={() => chat.setOutsideHandoffHours(!chat.outsideHandoffHours)}
            >
              {t('botForm.simulator.outsideHandoffToggle')}
            </Chip>
          )}
          <Chip
            icon="WandSparkles"
            pressed={chat.useAi}
            disabled={!chat.aiAvailable}
            onClick={() => chat.setUseAi(!chat.useAi)}
          >
            {chat.aiAvailable ? t('botForm.simulator.aiToggle') : t('botForm.simulator.aiToggleLocked')}
          </Chip>
          {SIMULATOR_SCENARIOS.map((scenario) => (
            <Chip key={scenario.kind} disabled={chat.isTyping} onClick={() => chat.send(scenario.phrase(config, t), scenario.kind)}>
              {t(scenario.label)}
            </Chip>
          ))}
        </div>
      </div>

      {slots.renderComposer({
        onSend: (text) => chat.send(text),
        disabled: chat.isTyping,
        quickReplies: config.quickReplies.map((reply) => reply.text).filter((text) => text.trim()),
      })}
    </section>
  );
};
