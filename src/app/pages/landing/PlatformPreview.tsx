import { useEffect, useRef, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { formatDateTime } from '@/shared/i18n/formatters';
import { BrandLogo, Icon, SourcesFooter } from '@/shared/ui';
import { DEMO_BOT_CONFIDENCE, DEMO_BOT_SOURCE } from './demo.constants';
import {
  HandoffNotice,
  OrderAttachment,
  ProductAttachment,
  StepAvatar,
  TypingBubble,
  type Step,
} from './PlatformPreviewParts';
import { PlatformPreviewOverlays } from './PlatformPreviewOverlays';
import { PlatformPreviewPlayerBar } from './PlatformPreviewPlayerBar';

const PREFERS_REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia(PREFERS_REDUCED_MOTION_QUERY).matches;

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
                <Icon size="sm" name="MessageSquare" className="shrink-0" />
                <span className="truncate">{t('marketing.previewConversations')}</span>
              </div>
              <div className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 transition-colors hover:text-[var(--color-text)]">
                <Icon size="sm" name="Package" className="shrink-0" />
                <span className="truncate">{t('marketing.previewCatalog')}</span>
              </div>
              <div className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 transition-colors hover:text-[var(--color-text)]">
                <Icon size="sm" name="ShoppingBag" className="shrink-0" />
                <span className="truncate">{t('marketing.previewOrders')}</span>
              </div>
              <div className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 transition-colors hover:text-[var(--color-text)]">
                <Icon size="sm" name="Users" className="shrink-0" />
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
                                <Icon size="xs" name="Check" className="text-[var(--color-text-muted)]" />
                              )}
                              {canShowTicks && checkStatus === 'delivered' && (
                                <Icon size="xs" name="CheckCheck" className="text-[var(--color-text-muted)]" />
                              )}
                              {canShowTicks && checkStatus === 'read' && (
                                <Icon size="xs" name="CheckCheck" className="text-[var(--color-info)]" />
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

              <PlatformPreviewOverlays showSuccessOverlay={showSuccessOverlay} showPlayOverlay={showPlayOverlay} onReplay={handlePlay} />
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
                <Icon size="sm" name="Send" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <PlatformPreviewPlayerBar
        steps={steps}
        currentStep={currentStep}
        isPlaying={isPlaying}
        isFinished={isFinished}
        onSelectStep={advanceStep}
        onToggle={togglePlayback}
      />

      <p className="mt-3 flex items-center justify-center gap-1.5 px-2 text-center text-[11px] leading-relaxed text-[var(--color-text-muted)]">
        <Icon size="xs" name="Info" className="shrink-0 text-[var(--color-primary)]" />
        <span>{t('marketing.flowDisclaimer')}</span>
      </p>
    </figure>
  );
};
