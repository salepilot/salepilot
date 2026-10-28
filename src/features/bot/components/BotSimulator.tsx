import React, { useEffect, useRef, useState } from 'react';
import { Send, RotateCcw, Bot, User as UserIcon, AlertCircle, Sparkles } from 'lucide-react';
import { Button, Input, Badge } from '@/shared/ui';
import { useTranslation, formatDateTime } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import type { BotConfigFormValues } from '../model/validation';
import { SIMULATOR_WELCOME_ID } from '../api/bot.constants';

interface BotSimulatorProps {
  config: BotConfigFormValues;
  onClose?: () => void;
}

interface SimulatedMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  at: Date;
  isHandoff?: boolean;
}

const TYPING_DELAY_MS = 600;
const TIME_ONLY = { dateStyle: undefined, timeStyle: 'short' } as const;
const TONE_LABEL: Record<BotConfigFormValues['tone'], TranslationKey> = {
  formal: 'botForm.simulator.toneLabels.formal',
  cercano: 'botForm.simulator.toneLabels.cercano',
  neutro: 'botForm.simulator.toneLabels.neutro',
};
const DISCOUNT_WORDS = ['descuento', 'rebaja', 'precio'];
const SHIPPING_WORDS = ['envío', 'despacho', 'entrega'];
const RETURN_WORDS = ['devolución', 'cambio', 'garantía'];
const QUICK_REPLY_PREVIEW_LENGTH = 10;

const matchesAny = (text: string, words: readonly string[]): boolean => words.some((word) => text.includes(word));

/**
 * Simula respuestas con la configuración que se está editando. Es una vista previa de las reglas
 * (traspaso, temas prohibidos, políticas, descuento): no usa IA ni inventa condiciones del negocio.
 */
export const BotSimulator: React.FC<BotSimulatorProps> = ({ config }) => {
  const { t } = useTranslation();
  const greeting = config.welcomeMessage || t('botForm.simulator.greeting');
  const [messages, setMessages] = useState<SimulatedMessage[]>(() => [{ id: SIMULATOR_WELCOME_ID, sender: 'bot', text: greeting, at: new Date() }]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [failCount, setFailCount] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const botName = config.botName || t('botForm.simulator.botFallbackName');

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  const handleReset = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setMessages([{ id: `msg_${Date.now()}`, sender: 'bot', text: greeting, at: new Date() }]);
    setFailCount(0);
    setInputText('');
    setIsTyping(false);
  };

  const generateBotResponse = (userMessage: string): { text: string; isHandoff?: boolean } => {
    const lower = userMessage.toLowerCase().trim();

    if (config.handoffTriggers.some((trigger) => trigger.trim() && lower.includes(trigger.toLowerCase().trim()))) {
      return { text: config.handoffMessage || t('botForm.simulator.handoffDefault'), isHandoff: true };
    }
    if (config.forbiddenTopics.some((topic) => topic.trim() && lower.includes(topic.toLowerCase().trim()))) {
      return { text: t('botForm.simulator.forbidden') };
    }
    if (matchesAny(lower, DISCOUNT_WORDS)) {
      return { text: config.maxDiscountPercentage > 0 ? t('botForm.simulator.discount', { value: config.maxDiscountPercentage }) : t('botForm.simulator.noDiscount') };
    }
    if (matchesAny(lower, SHIPPING_WORDS)) {
      return { text: config.shippingPolicy || t('botForm.simulator.shippingMissing') };
    }
    if (matchesAny(lower, RETURN_WORDS)) {
      return { text: config.returnPolicy || t('botForm.simulator.returnsMissing') };
    }
    const quickReply = config.quickReplies.find((reply) => lower.includes(reply.shortcut.toLowerCase()) || lower.includes(reply.text.toLowerCase().substring(0, QUICK_REPLY_PREVIEW_LENGTH)));
    if (quickReply) return { text: quickReply.text };

    const nextFailCount = failCount + 1;
    setFailCount(nextFailCount);
    if (config.autoHandoffEnabled && nextFailCount >= config.maxUnansweredMessages) {
      return { text: t('botForm.simulator.retriesExceeded', { message: config.handoffMessage, count: config.maxUnansweredMessages }), isHandoff: true };
    }
    return { text: t('botForm.simulator.fallback', { text: userMessage, tone: t(TONE_LABEL[config.tone]) }) };
  };

  const handleSend = (event?: React.FormEvent) => {
    event?.preventDefault();
    const text = inputText.trim();
    if (!text || isTyping) return;

    setMessages((previous) => [...previous, { id: `usr_${Date.now()}`, sender: 'user', text, at: new Date() }]);
    setInputText('');
    setIsTyping(true);

    timerRef.current = setTimeout(() => {
      const response = generateBotResponse(text);
      setMessages((previous) => [...previous, { id: `bot_${Date.now()}`, sender: 'bot', text: response.text, at: new Date(), ...(response.isHandoff ? { isHandoff: true } : {}) }]);
      setIsTyping(false);
    }, TYPING_DELAY_MS);
  };

  return (
    <section aria-label={t('botForm.simulator.title')} className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-3xl flex flex-col h-[70dvh] max-h-[560px] min-h-96 max-w-full overflow-hidden">
      <div className="p-4 bg-[var(--color-surface-subtle)] border-b border-[var(--color-border)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <Bot size={20} aria-hidden="true" className="text-[var(--color-primary)] shrink-0" />
          <div className="min-w-0">
            <h2 className="font-bold text-sm text-[var(--color-text)] flex items-center gap-1.5 flex-wrap">
              <span>{t('botForm.simulator.title')}</span>
              <Badge variant="info" className="text-[11px] py-0 px-1.5">
                {t('botForm.simulator.badge')}
              </Badge>
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">{t('botForm.simulator.meta', { tone: t(TONE_LABEL[config.tone]), discount: config.maxDiscountPercentage })}</p>
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={handleReset} className="text-xs gap-1 shrink-0" aria-label={t('botForm.simulator.resetAria')}>
          <RotateCcw size={13} aria-hidden="true" />
          <span>{t('botForm.simulator.reset')}</span>
        </Button>
      </div>

      <p className="bg-[var(--color-primary-light)] px-4 py-2 flex items-center gap-2 text-xs text-[var(--color-text)]">
        <Sparkles size={14} aria-hidden="true" className="shrink-0 text-[var(--color-primary)]" />
        <span>{t('botForm.simulator.notice')}</span>
      </p>

      <div role="log" aria-live="polite" className="flex-1 p-4 overflow-y-auto space-y-3 bg-[var(--color-surface-subtle)]">
        {messages.map((message) => (
          <div key={message.id} className={`flex flex-col ${message.sender === 'user' ? 'items-end' : 'items-start'}`}>
            <div className="flex items-center gap-1.5 mb-1 text-xs text-[var(--color-text-muted)]">
              {message.sender === 'bot' ? <Bot size={12} aria-hidden="true" /> : <UserIcon size={12} aria-hidden="true" />}
              <span className="font-semibold">{message.sender === 'bot' ? botName : t('botForm.simulator.you')}</span>
              <span>{formatDateTime(message.at, TIME_ONLY)}</span>
            </div>
            <div
              className={`p-3 rounded-2xl max-w-[85%] text-sm leading-relaxed ${
                message.sender === 'user'
                  ? 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)]'
                  : message.isHandoff
                    ? 'bg-[var(--color-warning-bg)] text-[var(--color-warning-text)] font-medium'
                    : 'bg-[var(--color-surface)] text-[var(--color-text)] border border-[var(--color-border)]'
              }`}
            >
              {message.isHandoff && (
                <p className="flex items-center gap-1 text-xs font-bold mb-1">
                  <AlertCircle size={13} aria-hidden="true" />
                  <span>{t('botForm.simulator.handoff')}</span>
                </p>
              )}
              <p>{message.text}</p>
            </div>
          </div>
        ))}

        {isTyping && (
          <p role="status" className="flex items-center gap-2 text-xs text-[var(--color-text-muted)] pl-2">
            <Bot size={14} aria-hidden="true" />
            <span>{t('botForm.simulator.typing', { name: botName })}</span>
          </p>
        )}
      </div>

      {config.quickReplies.length > 0 && (
        <div className="p-2 bg-[var(--color-surface)] border-t border-[var(--color-border)] flex items-center gap-1.5 overflow-x-auto">
          <span className="text-xs font-bold text-[var(--color-text-muted)] shrink-0 px-1">{t('botForm.simulator.shortcuts')}</span>
          {config.quickReplies.map((reply) => (
            <button
              key={reply.id}
              type="button"
              onClick={() => setInputText(reply.shortcut)}
              className="text-xs font-mono bg-[var(--color-surface-subtle)] px-2.5 min-h-11 rounded-lg border border-[var(--color-border)] shrink-0"
            >
              {reply.shortcut}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={handleSend} className="p-3 bg-[var(--color-surface)] border-t border-[var(--color-border)] flex items-center gap-2 shrink-0">
        <Input
          value={inputText}
          onChange={(event) => setInputText(event.target.value)}
          placeholder={t('botForm.simulator.inputPlaceholder')}
          className="flex-1 text-xs"
          aria-label={t('botForm.simulator.inputLabel')}
        />
        <Button type="submit" variant="primary" size="sm" disabled={!inputText.trim() || isTyping} className="shrink-0 min-h-11 min-w-11" aria-label={t('botForm.simulator.send')}>
          <Send size={14} aria-hidden="true" />
        </Button>
      </form>
    </section>
  );
};
