import { useEffect, useRef, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { formatCurrencyCOP, formatDateTime } from '@/shared/i18n/formatters';
import { BrandLogo, Icon, IconButton, SourcesFooter, Tooltip } from '@/shared/ui';
import { DEMO_BOT_CONFIDENCE, DEMO_BOT_SOURCE, DEMO_PRODUCT } from './demo.constants';

const PREFERS_REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia(PREFERS_REDUCED_MOTION_QUERY).matches;

type Sender = 'customer' | 'bot' | 'advisor' | 'system';

interface Step {
  id: string;
  sender: Sender;
  /** Aviso de sistema en el hilo (traspaso), sin burbuja ni avatar. */
  notice?: boolean;
  badgeText: string;
  senderName: string;
  message: string;
}

/** Avatar del autor del mensaje. El cliente y el asesor tienen iniciales; el bot y el sistema, su marca. */
const StepAvatar = ({ sender }: { sender: Sender }) => {
  const { t } = useTranslation();

  if (sender === 'customer') {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] text-xs font-bold text-[var(--color-warning-text)] shadow-xs">
        {t('marketing.previewCustomerInitials')}
      </span>
    );
  }
  if (sender === 'advisor') {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-light)] text-xs font-bold text-[var(--color-primary)] shadow-xs">
        {t('marketing.previewAdvisorInitials')}
      </span>
    );
  }
  if (sender === 'bot') {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-primary-light)] p-1.5 shadow-xs">
        <BrandLogo variant="mark" className="h-4 w-4" />
      </span>
    );
  }
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] text-[var(--color-success-text)] shadow-xs">
      <Icon size={16} name="Sparkles" className="h-4 w-4" />
    </span>
  );
};

/** Indicador de «escribiendo» del cliente o del bot. El asesor escribe en el compositor, no aquí. */
const TypingBubble = ({ sender }: { sender: 'customer' | 'bot' }) => {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-2.5 py-1 transition-all duration-300 animate-fade-in">
      <StepAvatar sender={sender} />
      <div className="flex min-w-0 items-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3.5 py-2 shadow-2xs">
        <span className="truncate text-xs font-semibold text-[var(--color-text)]">
          {sender === 'customer' ? t('marketing.previewCustomerName') : t('marketing.previewBotSender')}
        </span>
        <span className="shrink-0 text-[10px] text-[var(--color-text-muted)]">{t('marketing.flowTyping')}</span>
        <span className="ml-1 inline-flex shrink-0 items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)] animate-bounce [animation-delay:-0.3s]" />
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)] animate-bounce [animation-delay:-0.15s]" />
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)] animate-bounce" />
        </span>
      </div>
    </div>
  );
};

/** Aviso central del traspaso: el bot deja de responder y entra una persona. */
const HandoffNotice = ({ text }: { text: string }) => (
  <div className="flex items-center justify-center gap-2 py-1 text-[10px] font-semibold text-[var(--color-text-muted)]">
    <span className="h-px flex-1 bg-[var(--color-border)]" aria-hidden="true" />
    <Icon size={14} name="Users" className="h-3.5 w-3.5 shrink-0 text-[var(--color-primary)]" />
    <span className="text-center">{text}</span>
    <span className="h-px flex-1 bg-[var(--color-border)]" aria-hidden="true" />
  </div>
);

/** Adjunto de producto del paso «Catálogo recomendado», como una tarjeta del catálogo dentro del chat. */
const ProductAttachment = () => {
  const { t } = useTranslation();
  return (
    <div className="mt-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary-light)] text-[var(--color-primary)]">
          <Icon size={16} name="Package" className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-bold text-[var(--color-text)]">{t('marketing.previewProductName')}</p>
          <p className="text-[10px] text-[var(--color-text-muted)]">
            {t('marketing.previewStockAvailable', { count: DEMO_PRODUCT.stock })}
          </p>
        </div>
        <span className="shrink-0 font-mono text-xs font-extrabold text-[var(--color-primary)]">
          {formatCurrencyCOP(DEMO_PRODUCT.priceCop)}
        </span>
      </div>
    </div>
  );
};

/** Adjunto de pedido del cierre: el mismo flujo conversacional termina en una orden, no en un texto. */
const OrderAttachment = () => {
  const { t } = useTranslation();
  return (
    <div className="mt-2 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-surface)] p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--color-text)]">
          <Icon size={14} name="ShoppingBag" className="h-3.5 w-3.5 text-[var(--color-primary)]" />
          {t('marketing.previewChatOrderTitle')}
        </span>
        <span className="shrink-0 rounded-md bg-[var(--color-success-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-success-text)]">
          {t('marketing.previewOrderStatus')}
        </span>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-[var(--color-text-muted)]">
        <span>{t('marketing.previewOrderTotal')}</span>
        <span className="shrink-0 font-mono text-xs font-extrabold text-[var(--color-text)]">
          {formatCurrencyCOP(DEMO_PRODUCT.priceCop)}
        </span>
      </div>
    </div>
  );
};

export const PlatformPreview = () => {
  const { t } = useTranslation();
  const [currentStep, setCurrentStep] = useState(0);
  const [systemTimes, setSystemTimes] = useState<string[]>([]);
  const [showSuccessOverlay, setShowSuccessOverlay] = useState(false);
  /** La animación empieza pausada si el sistema pide menos movimiento. */
  const [isPlaying, setIsPlaying] = useState(() => !prefersReducedMotion());
  const [showPlayOverlay, setShowPlayOverlay] = useState(() => prefersReducedMotion());

  useEffect(() => {
    const updateTimes = () => {
      const now = new Date();
      const time = (offsetMinutes: number) =>
        formatDateTime(new Date(now.getTime() - offsetMinutes * 60 * 1000), {
          dateStyle: undefined,
          timeStyle: 'short',
        });
      setSystemTimes([time(3), time(2), time(1), time(0), time(1), time(0), time(0)]);
    };
    updateTimes();
    const interval = setInterval(updateTimes, 30000);
    return () => clearInterval(interval);
  }, []);

  /* eslint-disable i18next/no-literal-string -- ids y remitentes del mock; los textos visibles salen de i18n */
  const steps: readonly Step[] = [
    {
      id: 'lead',
      sender: 'customer',
      badgeText: t('marketing.flowStep0Title'),
      senderName: t('marketing.previewLeadSender'),
      message: t('marketing.flowStep0Msg'),
    },
    {
      id: 'catalog',
      sender: 'bot',
      badgeText: t('marketing.flowStep1Title'),
      senderName: t('marketing.previewBotSender'),
      message: t('marketing.flowStep1Msg'),
    },
    {
      id: 'shipping',
      sender: 'customer',
      badgeText: t('marketing.flowStep2Title'),
      senderName: t('marketing.previewCustomerName'),
      message: t('marketing.flowStep2Msg'),
    },
    {
      id: 'handoff',
      sender: 'system',
      notice: true,
      badgeText: t('marketing.flowHandoffTitle'),
      senderName: t('marketing.previewSystemSender'),
      message: t('marketing.flowHandoffNotice'),
    },
    {
      id: 'advisor',
      sender: 'advisor',
      badgeText: t('marketing.flowAdvisorTitle'),
      senderName: t('marketing.previewAdvisorSender'),
      message: t('marketing.flowAdvisorMsg'),
    },
    {
      id: 'confirm',
      sender: 'customer',
      badgeText: t('marketing.flowConfirmTitle'),
      senderName: t('marketing.previewCustomerName'),
      message: t('marketing.flowConfirmMsg'),
    },
    {
      id: 'success',
      sender: 'system',
      badgeText: t('marketing.flowSuccessTitle'),
      senderName: t('marketing.previewSystemSender'),
      message: t('marketing.flowSuccessMsg'),
    },
  ];
  /* eslint-enable i18next/no-literal-string */

  const [phase, setPhase] = useState<'typing' | 'sending' | 'delivered' | 'read'>('typing');
  /** Solo el asesor humano escribe en el compositor; el bot responde con su indicador en el hilo. */
  const [composerText, setComposerText] = useState('');

  const stepData = steps[currentStep];
  const isLastStep = currentStep === steps.length - 1;
  const isFinished = showPlayOverlay && isLastStep;

  const advanceStep = (nextStep: number) => {
    setShowSuccessOverlay(false);
    setShowPlayOverlay(false);
    setPhase('typing');
    setComposerText('');
    setCurrentStep(nextStep);
    setIsPlaying(true);
  };

  const handlePlay = () => {
    advanceStep(0);
  };

  const togglePlayback = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (showPlayOverlay) {
      handlePlay();
      return;
    }
    setShowPlayOverlay(false);
    setIsPlaying(true);
  };

  useEffect(() => {
    if (!isPlaying) return;

    const timers: ReturnType<typeof setTimeout>[] = [];
    let typeInterval: ReturnType<typeof setInterval> | undefined;
    const schedule = (fn: () => void, ms: number) => {
      timers.push(setTimeout(fn, ms));
    };
    const completeStep = () => {
      setPhase('read');
      if (!isLastStep) return;
      schedule(() => {
        setShowSuccessOverlay(true);
        schedule(() => {
          setShowSuccessOverlay(false);
          setIsPlaying(false);
          setShowPlayOverlay(true);
        }, 2500);
      }, 1400);
    };

    if (stepData.sender === 'customer') {
      schedule(completeStep, 900);
    } else if (stepData.sender === 'system') {
      schedule(completeStep, 800);
    } else if (stepData.sender === 'bot') {
      // El bot «escribe» en el hilo, no en el compositor del asesor.
      schedule(() => setPhase('sending'), 1400);
      schedule(() => setPhase('delivered'), 1900);
      schedule(completeStep, 2500);
    } else if (stepData.sender === 'advisor') {
      // El asesor humano sí escribe en el compositor, carácter a carácter, y luego envía.
      const target = stepData.message;
      let charIdx = 0;
      typeInterval = setInterval(() => {
        charIdx++;
        setComposerText(target.slice(0, charIdx));
        if (charIdx >= target.length) {
          clearInterval(typeInterval);
          schedule(() => {
            setComposerText('');
            setPhase('sending');
            schedule(() => setPhase('delivered'), 500);
            schedule(completeStep, 1100);
          }, 600);
        }
      }, 30);
    }

    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      if (typeInterval) clearInterval(typeInterval);
    };
  }, [currentStep, stepData.sender, stepData.message, isPlaying, isLastStep]);

  useEffect(() => {
    if (!isPlaying || isLastStep) return;
    const interval = setInterval(() => {
      setPhase('typing');
      setComposerText('');
      setCurrentStep((prev) => (prev + 1) % steps.length);
    }, 4800);
    return () => clearInterval(interval);
  }, [isPlaying, currentStep, steps.length, isLastStep]);

  const chatContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [currentStep, phase]);

  const stepIndicator = t('marketing.flowStepIndicator', { current: currentStep + 1, total: steps.length });
  const composerIsTyping = stepData.sender === 'advisor' && phase === 'typing';

  return (
    <figure className="relative mx-auto w-full max-w-2xl select-none">
      <figcaption className="sr-only">{t('marketing.previewLabel')}</figcaption>
      <div className="absolute -inset-4 rounded-[2rem] bg-[var(--color-primary-light)]/70 blur-2xl sm:-inset-8 animate-pulse" />

      <div className="relative overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl sm:rounded-3xl">
        {/* Chrome: solo el marco del producto simulado */}
        <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3 sm:px-5 bg-[var(--color-surface-subtle)]">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-red-400" aria-hidden="true" />
            <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" aria-hidden="true" />
            <span className="h-2.5 w-2.5 rounded-full bg-green-400" aria-hidden="true" />
            <span className="ml-3 text-xs font-semibold tracking-wide text-[var(--color-text)]">{t('marketing.flowTitle')}</span>
          </div>
        </div>

        <div className="grid sm:grid-cols-[10rem_1fr]">
          <aside aria-hidden="true" className="hidden border-r border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 sm:block">
            <div className="mb-6 flex items-center gap-2 px-1.5 text-sm font-bold text-[var(--color-text)]">
              <BrandLogo variant="full" className="h-6 w-[104px]" />
            </div>
            <div className="space-y-1 text-xs font-medium text-[var(--color-text-muted)]">
              <div className="flex w-full items-center gap-2 rounded-lg bg-[var(--color-primary-light)] px-2.5 py-2 font-bold text-[var(--color-primary)] shadow-xs">
                <Icon size={16} name="MessageSquare" className="h-4 w-4 shrink-0" />
                <span className="truncate">{t('marketing.previewConversations')}</span>
              </div>
              <div className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 transition-colors hover:text-[var(--color-text)]">
                <Icon size={16} name="Package" className="h-4 w-4 shrink-0" />
                <span className="truncate">{t('marketing.previewCatalog')}</span>
              </div>
              <div className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 transition-colors hover:text-[var(--color-text)]">
                <Icon size={16} name="ShoppingBag" className="h-4 w-4 shrink-0" />
                <span className="truncate">{t('marketing.previewOrders')}</span>
              </div>
              <div className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 transition-colors hover:text-[var(--color-text)]">
                <Icon size={16} name="Users" className="h-4 w-4 shrink-0" />
                <span className="truncate">{t('marketing.previewTeam')}</span>
              </div>
            </div>
          </aside>

          <div className="flex min-w-0 flex-col bg-[var(--color-surface)]">
            {/* Cabecera del chat: contacto y canal, sin controles de la demo */}
            <div className="flex items-center gap-2.5 border-b border-[var(--color-border)] px-4 py-3 sm:px-5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] text-xs font-bold text-[var(--color-warning-text)]">
                {t('marketing.previewCustomerInitials')}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-[var(--color-text)]">{t('marketing.previewCustomerName')}</p>
                <p className="flex items-center gap-1 text-[10px] text-[var(--color-text-muted)]">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-success-text)]" aria-hidden="true" />
                  {t('marketing.previewChannelWhatsApp')}
                  {/* eslint-disable-next-line i18next/no-literal-string -- separador tipográfico, no texto */}
                  <span aria-hidden="true"> · </span>
                  {t('marketing.previewOnline')}
                </p>
              </div>
            </div>

            {/* Conversación: los adjuntos y el traspaso viven dentro del hilo */}
            <div className="relative">
              <div ref={chatContainerRef} className="h-[19rem] overflow-y-auto p-4 space-y-3.5 sm:h-[21rem] sm:p-5">
                {steps
                  .slice(0, phase === 'typing' && !stepData.notice ? currentStep : currentStep + 1)
                  .map((msg, idx) => {
                    if (msg.notice) {
                      return <HandoffNotice key={msg.id} text={msg.message} />;
                    }

                    const isLatest = idx === currentStep;
                    const stepTime = systemTimes[idx] ?? '';
                    const canShowTicks = msg.sender === 'bot' || msg.sender === 'advisor';

                    let checkStatus: 'sending' | 'delivered' | 'read' = 'read';
                    if (isLatest) {
                      if (phase === 'sending') checkStatus = 'sending';
                      else if (phase === 'delivered') checkStatus = 'delivered';
                      else checkStatus = 'read';
                    }

                    return (
                      <div key={msg.id} className="flex gap-2.5 items-start transition-all duration-500 animate-fade-in">
                        <StepAvatar sender={msg.sender} />
                        <div className="flex-1 space-y-1 min-w-0">
                          <span className="text-xs font-bold text-[var(--color-text)] truncate block">{msg.senderName}</span>
                          <div
                            className={`p-3 rounded-2xl text-xs sm:text-sm leading-relaxed overflow-hidden ${
                              msg.id === 'success'
                                ? 'bg-[var(--color-success-bg)] border border-[var(--color-success-text)]/30 text-[var(--color-text)] font-semibold shadow-xs'
                                : 'bg-[var(--color-surface-subtle)] text-[var(--color-text)] border border-[var(--color-border)]'
                            }`}
                          >
                            <span>{msg.message}</span>
                            {msg.id === 'catalog' && <ProductAttachment />}
                            {msg.id === 'success' && <OrderAttachment />}
                            {msg.sender === 'bot' && (
                              <SourcesFooter sources={[DEMO_BOT_SOURCE]} confidence={DEMO_BOT_CONFIDENCE} />
                            )}
                            <span className="mt-1 flex items-center justify-end gap-1 text-[10px] font-normal leading-none text-[var(--color-text-muted)] select-none">
                              <span>{stepTime}</span>
                              {canShowTicks && checkStatus === 'sending' && (
                                <Icon size={14} name="Check" className="h-3.5 w-3.5 text-[var(--color-text-muted)]" />
                              )}
                              {canShowTicks && checkStatus === 'delivered' && (
                                <Icon size={14} name="CheckCheck" className="h-3.5 w-3.5 text-[var(--color-text-muted)]" />
                              )}
                              {canShowTicks && checkStatus === 'read' && (
                                <Icon size={14} name="CheckCheck" className="h-3.5 w-3.5 text-[var(--color-info)]" />
                              )}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                {phase === 'typing' && stepData.sender === 'customer' && <TypingBubble sender="customer" />}
                {phase === 'typing' && stepData.sender === 'bot' && <TypingBubble sender="bot" />}
              </div>

              {/* Superposiciones del reproductor, sobre la conversación */}
              <div
                className={`absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/40 dark:bg-black/60 backdrop-blur-xs transition-all duration-500 ${
                  showSuccessOverlay ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                }`}
              >
                <div
                  className={`flex flex-col items-center justify-center p-4 sm:p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-success-text)]/40 shadow-2xl transition-all duration-500 transform ${
                    showSuccessOverlay ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
                  }`}
                >
                  <div className="relative flex items-center justify-center h-14 w-14 sm:h-16 sm:w-16 rounded-full bg-[var(--color-success-text)] text-[var(--color-surface)] shadow-xl shadow-[var(--color-success-text)]/30">
                    <Icon size={40} name="Check" className="h-8 w-8 sm:h-10 sm:w-10 stroke-[3]" />
                    <span className="absolute -inset-1 rounded-full border-2 border-[var(--color-success-text)] animate-ping opacity-40" />
                  </div>
                  <span className="mt-2 text-sm sm:text-base font-extrabold text-[var(--color-success-text)] tracking-wide">
                    {t('marketing.previewSuccessTitle')}
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--color-text-muted)]">
                    {t('marketing.previewChatOrderTitle')}
                  </span>
                </div>
              </div>

              {showPlayOverlay && !showSuccessOverlay && (
                <button
                  type="button"
                  onClick={handlePlay}
                  aria-label={t('marketing.previewReplayAria')}
                  className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/50 dark:bg-black/70 backdrop-blur-xs transition-all duration-300 group cursor-pointer"
                >
                  <div className="flex flex-col items-center justify-center p-4 sm:p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-primary)]/40 shadow-2xl group-hover:scale-105 transition-transform">
                    <div className="relative flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-[var(--color-primary)] text-white shadow-lg shadow-[var(--color-primary)]/30 group-hover:bg-[var(--color-primary-hover)] transition-colors">
                      <Icon size={32} name="Play" className="h-7 w-7 sm:h-8 sm:w-8 ml-1 fill-white" />
                    </div>
                    <span className="mt-2.5 text-xs sm:text-sm font-bold text-[var(--color-text)]">
                      {t('marketing.previewReplay')}
                    </span>
                    <span className="text-[10px] font-medium text-[var(--color-text-muted)]">
                      {t('marketing.previewReplayHint')}
                    </span>
                  </div>
                </button>
              )}
            </div>

            {/* Compositor: solo el asesor escribe aquí */}
            <div className="flex items-center gap-2 border-t border-[var(--color-border)] px-4 py-3 sm:px-5">
              <div className="relative flex-1">
                <input
                  type="text"
                  readOnly
                  aria-label={t('marketing.composerPlaceholder')}
                  value={composerIsTyping ? composerText : ''}
                  placeholder={t('marketing.composerPlaceholder')}
                  className={`w-full rounded-xl border px-3.5 py-2 text-xs font-medium transition-all shadow-2xs ${
                    composerIsTyping
                      ? 'border-[var(--color-primary)] bg-[var(--color-surface)] text-[var(--color-text)] ring-2 ring-[var(--color-primary-light)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] placeholder-[var(--color-text-muted)]'
                  }`}
                />
              </div>
              <button
                type="button"
                aria-label={t('common.send')}
                disabled={stepData.sender !== 'advisor' || phase !== 'sending'}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-all shadow-2xs ${
                  stepData.sender === 'advisor' && phase === 'sending'
                    ? 'bg-[var(--color-primary)] text-white scale-110 ring-2 ring-[var(--color-primary-light)]'
                    : 'bg-[var(--color-primary-light)] text-[var(--color-primary)] opacity-80'
                }`}
              >
                <Icon size={16} name="Send" className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Barra del reproductor: los controles de la demo, fuera del producto simulado */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1" role="group" aria-label={t('marketing.previewStepsLabel')}>
            {steps.map((st, idx) => (
              <Tooltip key={st.id} content={st.badgeText}>
                <button
                  type="button"
                  aria-label={st.badgeText}
                  aria-current={idx === currentStep ? 'step' : undefined}
                  onClick={() => advanceStep(idx)}
                  className="flex min-h-6 min-w-6 items-center justify-center rounded-full transition-colors hover:bg-[var(--color-surface-subtle)]"
                >
                  <span
                    className={`block h-2.5 rounded-full transition-all duration-300 ${
                      idx === currentStep ? 'w-6 bg-[var(--color-primary)]' : 'w-2.5 bg-[var(--color-border)]'
                    }`}
                  />
                </button>
              </Tooltip>
            ))}
          </div>
          <span className="text-[11px] font-semibold text-[var(--color-text-muted)]">
            {isFinished ? (
              t('marketing.flowSuccessStatus')
            ) : (
              <>
                {stepIndicator}
                {/* eslint-disable-next-line i18next/no-literal-string -- separador tipográfico, no texto */}
                <span aria-hidden="true"> · </span>
                <span>{isPlaying ? stepData.badgeText : t('marketing.flowPaused')}</span>
              </>
            )}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <span className="hidden text-[10px] italic text-[var(--color-text-muted)] sm:inline">
            {isPlaying ? t('marketing.previewPlayingHelp') : t('marketing.previewPausedHelp')}
          </span>
          <IconButton
            variant="ghost"
            size="sm"
            onClick={togglePlayback}
            aria-label={isPlaying ? t('marketing.previewPause') : t('marketing.previewResume')}
            title={isPlaying ? t('marketing.previewPause') : t('marketing.previewResume')}
            tooltipPosition="top"
          >
            <Icon size={16} name={isPlaying ? 'Pause' : 'Play'} className="h-4 w-4" />
          </IconButton>
        </div>
      </div>

      <p className="mt-3 flex items-center justify-center gap-1.5 px-2 text-center text-[11px] leading-relaxed text-[var(--color-text-muted)]">
        <Icon size={14} name="Info" className="h-3.5 w-3.5 shrink-0 text-[var(--color-primary)]" />
        <span>{t('marketing.flowDisclaimer')}</span>
      </p>
    </figure>
  );
};
