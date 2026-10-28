import React, { useEffect, useRef } from 'react';
import { RotateCcw, Bot, Sparkles, Moon, Wand2, AlertTriangle } from 'lucide-react';
import { Button, Badge } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import type { BotConfigFormValues } from '../model/validation';
import type { ScenarioKind } from '../model/simulatorEngine';
import type { SimulatorChat, SimulatorMessage } from '../model/useSimulatorChat';
import { BOT_FIELD_LABEL, type BotFieldKey } from '../model/botFields.constants';
import { SOURCES_LOCALE, SOURCES_LIST_OPTIONS } from '../api/bot.constants';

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
}

interface Scenario {
  kind: ScenarioKind;
  label: TranslationKey;
  phrase: (config: BotConfigFormValues, t: (key: TranslationKey, params?: Record<string, string | number>) => string) => string;
}

const listFormat = new Intl.ListFormat(SOURCES_LOCALE, SOURCES_LIST_OPTIONS);

const firstWord = (words: readonly string[]): string | undefined => words.map((word) => word.trim()).find(Boolean);

const SCENARIOS: readonly Scenario[] = [
  { kind: 'welcome', label: 'botForm.simulator.scenarios.greet', phrase: (_config, t) => t('botForm.simulator.phrases.greet') },
  { kind: 'shipping', label: 'botForm.simulator.scenarios.shipping', phrase: (_config, t) => t('botForm.simulator.phrases.shipping') },
  { kind: 'returns', label: 'botForm.simulator.scenarios.returns', phrase: (_config, t) => t('botForm.simulator.phrases.returns') },
  { kind: 'discount', label: 'botForm.simulator.scenarios.discount', phrase: (_config, t) => t('botForm.simulator.phrases.discount') },
  {
    kind: 'handoff',
    label: 'botForm.simulator.scenarios.handoff',
    phrase: (config, t) => {
      const word = firstWord(config.handoffTriggers);
      return word ? t('botForm.simulator.phrases.handoff', { word }) : t('botForm.simulator.phrases.handoffNone');
    },
  },
  {
    kind: 'forbidden',
    label: 'botForm.simulator.scenarios.forbidden',
    phrase: (config, t) => {
      const word = firstWord(config.forbiddenTopics);
      return word ? t('botForm.simulator.phrases.forbidden', { word }) : t('botForm.simulator.phrases.forbiddenNone');
    },
  },
];

/**
 * Copia del chat de Conversaciones para probar el bot con el borrador del formulario. Cada ajuste (bienvenida,
 * fuera de horario, traspaso, políticas, respuestas rápidas, límites) cambia lo que el bot responde aquí.
 */
export const BotSimulator: React.FC<BotSimulatorProps> = ({ config, chat, slots, onEditField }) => {
  const { t } = useTranslation();
  const logRef = useRef<HTMLDivElement>(null);
  const scenarioDragRef = useRef<{ pointerId: number; startX: number; scrollLeft: number; moved: boolean } | null>(null);
  const suppressScenarioClickRef = useRef(false);
  const botName = config.botName.trim() || t('botForm.simulator.botFallbackName');
  const lastMessageId = chat.messages[chat.messages.length - 1]?.id;

  const renderEditLink = (message: SimulatorMessage) => {
    const field = message.field;
    if (!field || !onEditField) return null;
    return (
      <div className="-mt-2 mb-3 flex justify-end">
        <button type="button" onClick={() => onEditField(field)} className="min-h-11 px-2 text-[11px] font-semibold text-[var(--color-primary)] underline">
          {t('botForm.simulator.editField', { field: t(BOT_FIELD_LABEL[field]) })}
        </button>
      </div>
    );
  };

  const handleScenarioWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    const element = event.currentTarget;
    const maxScrollLeft = element.scrollWidth - element.clientWidth;
    if (maxScrollLeft <= 0) return;

    const delta = event.deltaX !== 0 ? event.deltaX : event.deltaY;
    if (delta === 0) return;

    const nextScrollLeft = Math.min(maxScrollLeft, Math.max(0, element.scrollLeft + delta));
    if (nextScrollLeft !== element.scrollLeft) {
      event.preventDefault();
      element.scrollLeft = nextScrollLeft;
    }
  };

  const handleScenarioPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    scenarioDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      scrollLeft: event.currentTarget.scrollLeft,
      moved: false,
    };
  };

  const handleScenarioPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = scenarioDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const distance = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(distance) < 4) return;

    if (!drag.moved) {
      drag.moved = true;
      if (typeof event.currentTarget.setPointerCapture === 'function') {
        event.currentTarget.setPointerCapture(event.pointerId);
      }
    }

    event.preventDefault();
    event.currentTarget.scrollLeft = drag.scrollLeft - distance;
  };

  const handleScenarioPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = scenarioDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    if (drag.moved) {
      suppressScenarioClickRef.current = true;
      if (
        typeof event.currentTarget.hasPointerCapture === 'function'
        && event.currentTarget.hasPointerCapture(event.pointerId)
      ) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    }
    scenarioDragRef.current = null;
  };

  const handleScenarioClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!suppressScenarioClickRef.current) return;
    suppressScenarioClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [lastMessageId, chat.isTyping]);

  return (
    <section aria-label={t('botForm.simulator.title')} className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-3xl flex flex-col h-[75dvh] max-h-[640px] min-h-96 max-w-full overflow-hidden">
      <div className="p-4 bg-[var(--color-surface)] border-b border-[var(--color-border)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <Bot size={20} aria-hidden="true" className="text-[var(--color-primary)] shrink-0" />
          <div className="min-w-0">
            <h2 className="font-bold text-sm text-[var(--color-text)] flex items-center gap-1.5 flex-wrap">
              <span className="break-words">{botName}</span>
              <Badge variant="info" className="text-[11px] py-0 px-1.5">
                {t('botForm.simulator.badge')}
              </Badge>
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">{t('botForm.simulator.meta', { tone: t(`botForm.simulator.toneLabels.${config.tone}`), discount: config.maxDiscountPercentage })}</p>
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={chat.reset} className="text-xs gap-1 shrink-0" aria-label={t('botForm.simulator.resetAria')}>
          <RotateCcw size={13} aria-hidden="true" />
          <span>{t('botForm.simulator.reset')}</span>
        </Button>
      </div>

      <p className="bg-[var(--color-primary-light)] px-4 py-2 flex items-center gap-2 text-xs text-[var(--color-text)] shrink-0">
        <Sparkles size={14} aria-hidden="true" className="shrink-0 text-[var(--color-primary)]" />
        <span>{t('botForm.simulator.notice')}</span>
      </p>

      <div ref={logRef} role="log" aria-live="polite" aria-label={t('botForm.simulator.title')} className="flex-1 overflow-y-auto bg-[var(--color-surface-subtle)] p-4 flex flex-col">
        <div className="mt-auto flex flex-col">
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
            <p role="status" className="flex items-center gap-2 text-xs text-[var(--color-text-muted)] pl-2 pb-2">
              <Bot size={14} aria-hidden="true" />
              <span>{t('botForm.simulator.typing', { name: botName })}</span>
            </p>
          )}
        </div>
      </div>

      {chat.error && (
        <p role="alert" className="flex items-start gap-2 bg-[var(--color-warning-bg)] px-4 py-2 text-xs text-[var(--color-warning-text)] shrink-0">
          <AlertTriangle size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span className="break-words">{chat.error}</span>
        </p>
      )}

      {chat.useAi && (
        <p className="bg-[var(--color-info-bg)] px-4 py-2 flex items-center gap-2 text-xs text-[var(--color-info-text)] shrink-0">
          <Wand2 size={14} aria-hidden="true" className="shrink-0" />
          <span>{t('botForm.simulator.aiNotice')}</span>
        </p>
      )}

      <div className="px-3 pt-2 pb-1 bg-[var(--color-surface)] border-t border-[var(--color-border)] shrink-0">
        <p className="text-xs font-bold text-[var(--color-text-muted)] px-1 pb-1">{t('botForm.simulator.scenariosLabel')}</p>
        <div
          role="group"
          aria-label={t('botForm.simulator.scenariosLabel')}
          onWheel={handleScenarioWheel}
          onPointerDown={handleScenarioPointerDown}
          onPointerMove={handleScenarioPointerMove}
          onPointerUp={handleScenarioPointerUp}
          onPointerCancel={handleScenarioPointerUp}
          onClickCapture={handleScenarioClickCapture}
          className="flex cursor-grab select-none items-center gap-1.5 overflow-x-auto overscroll-x-contain pb-1 scrollbar-hide"
        >
          <button
            type="button"
            aria-pressed={chat.outsideHours}
            onClick={() => chat.setOutsideHours(!chat.outsideHours)}
            className={`text-xs font-semibold px-2.5 min-h-11 rounded-lg border shrink-0 flex items-center gap-1.5 ${
              chat.outsideHours ? 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)] border-transparent' : 'bg-[var(--color-surface-subtle)] border-[var(--color-border)] text-[var(--color-text)]'
            }`}
          >
            <Moon size={13} aria-hidden="true" />
            <span>{t('botForm.simulator.outsideHoursToggle')}</span>
          </button>
          <button
            type="button"
            aria-pressed={chat.useAi}
            disabled={!chat.aiAvailable}
            onClick={() => chat.setUseAi(!chat.useAi)}
            className={`text-xs font-semibold px-2.5 min-h-11 rounded-lg border shrink-0 flex items-center gap-1.5 disabled:opacity-60 ${
              chat.useAi ? 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)] border-transparent' : 'bg-[var(--color-surface-subtle)] border-[var(--color-border)] text-[var(--color-text)]'
            }`}
          >
            <Wand2 size={13} aria-hidden="true" />
            <span>{chat.aiAvailable ? t('botForm.simulator.aiToggle') : t('botForm.simulator.aiToggleLocked')}</span>
          </button>
          {SCENARIOS.map((scenario) => (
            <button
              key={scenario.kind}
              type="button"
              disabled={chat.isTyping}
              onClick={() => chat.send(scenario.phrase(config, t), scenario.kind)}
              className="text-xs font-semibold bg-[var(--color-surface-subtle)] px-2.5 min-h-11 rounded-lg border border-[var(--color-border)] shrink-0 text-[var(--color-text)] disabled:opacity-50"
            >
              {t(scenario.label)}
            </button>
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
