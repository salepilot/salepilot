import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { formatDateTime } from '@/shared/i18n/formatters';
import { BrandLogo, ChatBubble, ChatComposer, ChatSurface, ChatTypingIndicator, Icon, SourcesFooter } from '@/shared/ui';
import { DEMO_BOT_CONFIDENCE, getDemoBotSource } from './demo.constants';
import { OrderAttachment, ProductAttachment, SystemNotice, type Step } from './PlatformPreviewParts';
import { PlatformPreviewOverlays } from './PlatformPreviewOverlays';
import { PlatformPreviewPlayerBar } from './PlatformPreviewPlayerBar';

const PREFERS_REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia(PREFERS_REDUCED_MOTION_QUERY).matches;

/**
 * Minutos que faltan para «ahora» en cada paso. Las horas se fijan al montar y nunca retroceden: el hilo
 * avanza de más antiguo a más reciente (la demo no recalcula las horas mientras se mira).
 */
const READ_PHASE = 'read' as const;
const STEP_MINUTES_AGO = [4, 3, 3, 2, 2, 1, 0] as const;

/**
 * Demo de la plataforma. Actores: la persona cliente (WhatsApp, a la izquierda), el asistente de IA (se identifica
 * como IA), la asesora Ana Ríos (persona) y el sistema (avisos del panel, en tercera persona). La IA no confirma
 * ventas ni cobra: el pago lo confirma el sistema. Un solo pedido (#3049, 1 unidad, total = precio del producto).
 */
export const PlatformPreview = () => {
  const { t } = useTranslation();
  const [currentStep, setCurrentStep] = useState(0);
  const [showSuccessOverlay, setShowSuccessOverlay] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);
  /** Con «reducir movimiento» la demo no se anima: muestra el hilo completo y quieto, y se reproduce solo si la persona lo pide. */
  const [isPlaying, setIsPlaying] = useState(() => !prefersReducedMotion());
  const [showPlayOverlay, setShowPlayOverlay] = useState(false);

  // La hora base se fija al montar (inicializador perezoso: no se recalcula al repintar).
  const [mountedAt] = useState(() => Date.now());
  const stepTimes = useMemo(() => {
    const now = mountedAt;
    return STEP_MINUTES_AGO.map((minutes) =>
      formatDateTime(new Date(now - minutes * 60 * 1000), { dateStyle: undefined, timeStyle: 'short' }),
    );
  }, [mountedAt]);

  /* eslint-disable i18next/no-literal-string -- ids y remitentes del mock; los textos visibles salen de i18n */
  const steps: readonly Step[] = [
    { id: 'lead', sender: 'customer', badgeText: t('marketing.flowStep0Title'), senderName: t('marketing.previewCustomerName'), message: t('marketing.flowStep0Msg') },
    { id: 'catalog', sender: 'bot', badgeText: t('marketing.flowStep1Title'), senderName: t('marketing.previewBotSender'), message: t('marketing.flowStep1Msg') },
    { id: 'shipping', sender: 'customer', badgeText: t('marketing.flowStep2Title'), senderName: t('marketing.previewCustomerName'), message: t('marketing.flowStep2Msg') },
    { id: 'handoff', sender: 'system', notice: true, badgeText: t('marketing.flowHandoffTitle'), senderName: t('marketing.previewSystemSender'), message: t('marketing.flowHandoffNotice') },
    { id: 'advisor', sender: 'advisor', badgeText: t('marketing.flowAdvisorTitle'), senderName: t('marketing.previewAdvisorSender'), message: t('marketing.flowAdvisorMsg') },
    { id: 'confirm', sender: 'customer', badgeText: t('marketing.flowConfirmTitle'), senderName: t('marketing.previewCustomerName'), message: t('marketing.flowConfirmMsg') },
    { id: 'success', sender: 'system', notice: true, badgeText: t('marketing.flowSuccessTitle'), senderName: t('marketing.previewSystemSender'), message: t('marketing.flowSuccessMsg') },
  ];
  /* eslint-enable i18next/no-literal-string */

  const lastStepIndex = steps.length - 1;
  /** En reposo con movimiento reducido el hilo se ve completo. */
  const [isStaticThread, setIsStaticThread] = useState(() => prefersReducedMotion());
  const [phase, setPhase] = useState<'typing' | 'sending' | 'delivered' | 'read'>(() => (prefersReducedMotion() ? 'read' : 'typing'));
  /** Solo la asesora escribe en el compositor; el asistente responde con su indicador en el hilo. */
  const [composerText, setComposerText] = useState('');

  const visibleStep = isStaticThread ? lastStepIndex : currentStep;
  const stepData = steps.at(visibleStep);
  const stepSender = stepData?.sender;
  const stepMessage = stepData?.message;
  const isLastStep = visibleStep === lastStepIndex;
  const isFinished = showPlayOverlay && isLastStep;

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const query = window.matchMedia(PREFERS_REDUCED_MOTION_QUERY);
    const handleChange = () => {
      setReducedMotion(query.matches);
      if (!query.matches) return;
      setIsPlaying(false);
      setShowSuccessOverlay(false);
      setShowPlayOverlay(false);
      setIsStaticThread(true);
      setPhase('read');
      setComposerText('');
    };
    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, []);

  const advanceStep = (nextStep: number) => {
    setShowSuccessOverlay(false);
    setShowPlayOverlay(false);
    setIsStaticThread(false);
    setPhase('typing');
    setComposerText('');
    setCurrentStep(nextStep);
    setIsPlaying(true);
  };

  const togglePlayback = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (showPlayOverlay || isStaticThread) {
      advanceStep(0);
      return;
    }
    setIsPlaying(true);
  };

  useEffect(() => {
    if (!isPlaying || stepSender === undefined || stepMessage === undefined) return undefined;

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

    if (stepSender === 'customer') {
      schedule(completeStep, 900);
    } else if (stepSender === 'system') {
      schedule(completeStep, 800);
    } else if (stepSender === 'bot') {
      // El asistente «escribe» en el hilo, no en el compositor de la asesora.
      schedule(() => setPhase('sending'), 1400);
      schedule(() => setPhase('delivered'), 1900);
      schedule(completeStep, 2500);
    } else if (stepSender === 'advisor') {
      // La asesora sí escribe en el compositor, carácter a carácter, y luego envía.
      const target = stepMessage;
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
  }, [visibleStep, stepSender, stepMessage, isPlaying, isLastStep]);

  useEffect(() => {
    if (!isPlaying || isLastStep) return undefined;
    const interval = setInterval(() => {
      setPhase('typing');
      setComposerText('');
      setCurrentStep((prev) => (prev + 1) % steps.length);
    }, 4800);
    return () => clearInterval(interval);
  }, [isPlaying, visibleStep, steps.length, isLastStep]);

  const chatContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatContainerRef.current?.scrollTo({
      top: chatContainerRef.current.scrollHeight,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  }, [visibleStep, phase, reducedMotion]);

  if (!stepData) return null;

  const composerIsTyping = stepData.sender === 'advisor' && phase === 'typing';
  const shownSteps = steps.slice(0, phase === 'typing' && !stepData.notice && !isStaticThread ? visibleStep : visibleStep + 1);

  const renderStatus = (index: number) => {
    const isLatest = index === visibleStep && !isStaticThread;
    const status: typeof phase = isLatest ? phase : READ_PHASE;
    if (status === 'sending') return <Icon size="xs" name="Check" />;
    if (status === 'delivered') return <Icon size="xs" name="CheckCheck" />;
    return <Icon size="xs" name="CheckCheck" className="text-[var(--color-info)]" />;
  };

  return (
    <figure className="relative mx-auto w-full max-w-2xl select-none">
      <figcaption className="sr-only">{t('marketing.previewLabel')}</figcaption>
      <div className="absolute -inset-4 rounded-[2rem] bg-[var(--color-primary-light)]/70 blur-2xl sm:-inset-8 motion-safe:animate-pulse" aria-hidden="true" />

      <div className="relative overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl sm:rounded-3xl">
        {/* Chrome: solo el marco del producto simulado */}
        <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3 sm:px-5 bg-[var(--color-surface-subtle)]">
          <div className="flex items-center gap-2">
            <span className="ml-1 text-xs font-semibold tracking-wide text-[var(--color-text)]">{t('marketing.flowTitle')}</span>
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
              <div className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2">
                <Icon size="sm" name="Package" className="shrink-0" />
                <span className="truncate">{t('marketing.previewCatalog')}</span>
              </div>
              <div className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2">
                <Icon size="sm" name="ShoppingBag" className="shrink-0" />
                <span className="truncate">{t('marketing.previewOrders')}</span>
              </div>
              <div className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2">
                <Icon size="sm" name="Users" className="shrink-0" />
                <span className="truncate">{t('marketing.previewTeam')}</span>
              </div>
            </div>
          </aside>

          <div className="flex min-w-0 flex-col bg-[var(--color-surface)]">
            {/* Cabecera del chat: contacto y canal, sin controles de la demo */}
            <div className="flex items-center gap-2.5 border-b border-[var(--color-border)] px-4 py-3 sm:px-5">
              <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] text-xs font-bold text-[var(--color-warning-text)]">
                {t('marketing.previewCustomerInitials')}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-[var(--color-text)]">{t('marketing.previewCustomerName')}</p>
                <p className="flex items-center gap-1 text-xs text-[var(--color-text-muted)]">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-success-text)]" aria-hidden="true" />
                  {t('marketing.previewChannelWhatsApp')}
                  {/* eslint-disable-next-line i18next/no-literal-string -- separador tipográfico, no texto */}
                  <span aria-hidden="true"> · </span>
                  {t('marketing.previewOnline')}
                </p>
              </div>
            </div>

            {/* Conversación: la animación es decorativa (aria-hidden); la transcripción estática la lee el lector de pantalla. */}
            <div className="relative">
              <ol className="sr-only" aria-label={t('marketing.previewTranscriptLabel')}>
                {steps.map((step) => (
                  <li key={step.id}>
                    <span>{step.senderName}</span> <span>{step.message}</span>
                  </li>
                ))}
              </ol>
              <ChatSurface
                ref={chatContainerRef}
                aria-hidden="true"
                className="h-[19rem] overflow-y-auto p-4 sm:h-[21rem] sm:p-5"
              >
                {shownSteps.map((msg, idx) => {
                  if (msg.notice) {
                    return (
                      <SystemNotice key={msg.id} text={msg.message} icon={msg.id === 'success' ? 'ShoppingBag' : 'Users'}>
                        {msg.id === 'success' && <OrderAttachment />}
                      </SystemNotice>
                    );
                  }
                  const isCustomer = msg.sender === 'customer';
                  return (
                    <ChatBubble
                      key={msg.id}
                      side={isCustomer ? 'incoming' : 'outgoing'}
                      tone={isCustomer ? 'surface' : msg.sender === 'bot' ? 'info' : 'brand'}
                      size="compact"
                      author={msg.senderName}
                      authorIcon={msg.sender === 'bot' ? <Icon name="Bot" size="xs" /> : undefined}
                      time={stepTimes[idx] ?? ''}
                      status={isCustomer ? undefined : renderStatus(idx)}
                      className="animate-fade-in"
                    >
                      <span>{msg.message}</span>
                      {msg.id === 'catalog' && <ProductAttachment />}
                      {msg.sender === 'bot' && <SourcesFooter sources={[getDemoBotSource()]} confidence={DEMO_BOT_CONFIDENCE} />}
                    </ChatBubble>
                  );
                })}

                {phase === 'typing' && !isStaticThread && stepData.sender === 'customer' && (
                  <ChatTypingIndicator label={`${t('marketing.previewCustomerName')} ${t('marketing.flowTyping')}`} />
                )}
              </ChatSurface>

              <PlatformPreviewOverlays showSuccessOverlay={showSuccessOverlay} showPlayOverlay={showPlayOverlay} onReplay={() => advanceStep(0)} />
            </div>

            {/* Compositor simulado: solo la asesora escribe aquí. Es parte del dibujo: fuera del árbol accesible e inerte. */}
            <div aria-hidden="true" inert className="border-t border-[var(--color-border)] px-4 py-3 sm:px-5">
              <ChatComposer
                value={composerIsTyping ? composerText : ''}
                onValueChange={() => undefined}
                onSubmit={(event) => event.preventDefault()}
                label={t('marketing.composerPlaceholder')}
                sendLabel={t('common.send')}
                placeholder={t('marketing.composerPlaceholder')}
              />
            </div>
          </div>
        </div>
      </div>

      <PlatformPreviewPlayerBar
        steps={steps}
        currentStep={visibleStep}
        isPlaying={isPlaying}
        isFinished={isFinished}
        onSelectStep={advanceStep}
        onToggle={togglePlayback}
      />

      <p className="mt-3 flex items-center justify-center gap-1.5 px-2 text-center text-xs leading-relaxed text-[var(--color-text-muted)]">
        <Icon size="xs" name="Info" className="shrink-0 text-[var(--color-primary)]" />
        <span>{t('marketing.flowDisclaimer')}</span>
      </p>
    </figure>
  );
};
