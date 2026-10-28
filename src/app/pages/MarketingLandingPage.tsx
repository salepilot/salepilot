/* eslint-disable i18next/no-literal-string */
import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Check,
  CheckCheck,
  Info,
  MessageSquare,
  Package,
  Play,
  Send,
  ShoppingBag,
  Sparkles,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import { BrandLogo } from '@/shared/ui';

interface FeatureCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
}

const panelOrigin = (): string => {
  const hostname = window.location.hostname.toLowerCase();
  const isLoopback = hostname === 'localhost' || hostname === '127.0.0.1';
  const isLocalSubdomain = hostname.endsWith('.localhost');

  if (!isLoopback && !isLocalSubdomain) return 'https://app.salepilot.co';

  const port = window.location.port ? `:${window.location.port}` : '';
  return `${window.location.protocol}//app.localhost${port}`;
};

const FeatureCard = ({ icon: Icon, title, description }: FeatureCardProps) => (
  <article className="flex h-full flex-col gap-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-sm sm:p-8">
    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
      <Icon aria-hidden="true" className="h-6 w-6" />
    </span>
    <div className="space-y-2">
      <h3 className="text-xl font-bold text-[var(--color-text)]">{title}</h3>
      <p className="leading-relaxed text-[var(--color-text-muted)]">{description}</p>
    </div>
  </article>
);

const PlatformPreview = () => {
  const { t } = useTranslation();
  const [currentStep, setCurrentStep] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [systemTimes, setSystemTimes] = useState<string[]>([]);
  const [showSuccessOverlay, setShowSuccessOverlay] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [showPlayOverlay, setShowPlayOverlay] = useState(false);

  useEffect(() => {
    const updateTimes = () => {
      const now = new Date();
      setSystemTimes([
        new Date(now.getTime() - 3 * 60 * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        new Date(now.getTime() - 2 * 60 * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        new Date(now.getTime() - 1 * 60 * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      ]);
    };
    updateTimes();
    const interval = setInterval(updateTimes, 30000);
    return () => clearInterval(interval);
  }, []);

  const steps = [
    {
      id: 'lead',
      sidebarIcon: MessageSquare,
      badgeText: t('marketing.flowStep0Title') || 'Lead entrante',
      badgeColor: 'bg-amber-500 text-white',
      senderName: 'Sofía Gómez (Lead WhatsApp)',
      senderAvatar: '💬',
      message: t('marketing.flowStep0Msg') || '¡Hola! ¿Tienen disponible el set de cuidado facial en stock?',
      metaLabel: 'Canal: WhatsApp • Calificación: Interesado',
      time: '10:42 AM',
      isCustomer: true,
    },
    {
      id: 'catalog',
      sidebarIcon: Package,
      badgeText: t('marketing.flowStep1Title') || 'Catálogo recomendado',
      badgeColor: 'bg-blue-600 text-white',
      senderName: 'SalePilot Bot / Asesor',
      senderAvatar: '🤖',
      message: t('marketing.flowStep1Msg') || '¡Hola! Sí, tenemos el Set Facial Botánico Pro ($180.000). ¿Te comparto el enlace de pago?',
      metaLabel: 'Producto adjunto: Set Facial Botánico Pro • $180.000',
      time: '10:42 AM',
      isCustomer: false,
    },
    {
      id: 'order',
      sidebarIcon: ShoppingBag,
      badgeText: t('marketing.flowStep2Title') || 'Aceptación de pedido',
      badgeColor: 'bg-purple-600 text-white',
      senderName: 'Sofía Gómez',
      senderAvatar: '🛒',
      message: t('marketing.flowStep2Msg') || '¡Sí, por favor! Confirmo la compra para envío a domicilio.',
      metaLabel: 'Pedido #3049 • Estado: Aceptado y pendiente de pago',
      time: '10:43 AM',
      isCustomer: true,
    },
    {
      id: 'success',
      sidebarIcon: Check,
      badgeText: t('marketing.flowStep3Title') || '¡Compra exitosa!',
      badgeColor: 'bg-emerald-600 text-white',
      senderName: 'Sistema SalePilot',
      senderAvatar: '🎉',
      message: t('marketing.flowStep3Msg') || '¡Pago confirmado y pedido #3049 completado con éxito! 🎉 Guía de despacho generada.',
      metaLabel: 'Venta cerrada con éxito • Conversión exitosa',
      time: '10:43 AM',
      isCustomer: false,
    },
  ];

  const [phase, setPhase] = useState<'typing' | 'sending' | 'delivered' | 'read'>('typing');
  const [typedText, setTypedText] = useState('');

  const stepData = steps[currentStep];

  const advanceStep = (nextStep: number) => {
    setShowSuccessOverlay(false);
    setShowPlayOverlay(false);
    setPhase('typing');
    setTypedText('');
    setCurrentStep(nextStep);
    setIsPlaying(true);
  };

  const handlePlay = () => {
    advanceStep(0);
  };

  useEffect(() => {
    if (!isPlaying) return;

    let t1: ReturnType<typeof setTimeout> | undefined;
    let t2: ReturnType<typeof setTimeout> | undefined;
    let t3: ReturnType<typeof setTimeout> | undefined;
    let tOverlay: ReturnType<typeof setTimeout> | undefined;
    let tRestart: ReturnType<typeof setTimeout> | undefined;
    let typeInterval: ReturnType<typeof setInterval> | undefined;

    if (stepData.isCustomer) {
      // Customer typing -> sending -> delivered -> read
      t1 = setTimeout(() => {
        setPhase('sending');
        t2 = setTimeout(() => {
          setPhase('delivered');
          t3 = setTimeout(() => {
            setPhase('read');
          }, 600);
        }, 500);
      }, 900);
    } else {
      // Vendor/Bot typing into composer input -> sending -> delivered -> read
      const targetText = stepData.message;
      let charIdx = 0;
      typeInterval = setInterval(() => {
        charIdx++;
        setTypedText(targetText.slice(0, charIdx));
        if (charIdx >= targetText.length) {
          clearInterval(typeInterval);
          setPhase('sending');
          t1 = setTimeout(() => {
            setPhase('delivered');
            setTypedText('');
            t2 = setTimeout(() => {
              setPhase('read');
              // Trigger success overlay at final step
              if (currentStep === steps.length - 1) {
                tOverlay = setTimeout(() => {
                  setShowSuccessOverlay(true);
                  tRestart = setTimeout(() => {
                    setShowSuccessOverlay(false);
                    setIsPlaying(false);
                    setShowPlayOverlay(true);
                  }, 2500);
                }, 400);
              }
            }, 600);
          }, 400);
        }
      }, Math.max(18, Math.floor(1100 / targetText.length)));
    }

    return () => {
      if (t1) clearTimeout(t1);
      if (t2) clearTimeout(t2);
      if (t3) clearTimeout(t3);
      if (tOverlay) clearTimeout(tOverlay);
      if (tRestart) clearTimeout(tRestart);
      if (typeInterval) clearInterval(typeInterval);
    };
  }, [currentStep, stepData.isCustomer, stepData.message, steps.length, isPlaying]);

  useEffect(() => {
    if (!isPlaying || isPaused || currentStep === steps.length - 1) return;
    const interval = setInterval(() => {
      setPhase('typing');
      setTypedText('');
      setCurrentStep((prev) => (prev + 1) % steps.length);
    }, 4800);
    return () => clearInterval(interval);
  }, [isPlaying, isPaused, currentStep, steps.length]);

  const chatContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [currentStep, phase, typedText]);

  return (
    <figure 
      className="relative mx-auto w-full max-w-2xl select-none"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <figcaption className="sr-only">{t('marketing.previewLabel')}</figcaption>
      <div className="absolute -inset-4 rounded-[2rem] bg-[var(--color-primary-light)]/70 blur-2xl sm:-inset-8 animate-pulse" />
      <div className="relative overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3 sm:px-5 bg-[var(--color-surface-subtle)]">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-green-400" />
            <span className="ml-3 text-xs font-semibold tracking-wide text-[var(--color-text)]">{t('marketing.flowTitle')}</span>
          </div>
          <div className="flex items-center gap-1.5" role="tablist" aria-label={t('marketing.workflowTitle')}>
            {steps.map((st, idx) => (
              <button
                key={st.id}
                role="tab"
                aria-selected={idx === currentStep}
                onClick={() => advanceStep(idx)}
                className={`h-2 rounded-full transition-all duration-300 ${
                  idx === currentStep ? 'w-6 bg-[var(--color-primary)]' : 'w-2 bg-[var(--color-border)] hover:bg-[var(--color-text-muted)]'
                }`}
                title={t('marketing.heroPrimaryCta')}
              />
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-[10rem_1fr]">
          <aside className="hidden border-r border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 sm:block">
            <div className="mb-6 flex items-center gap-2 px-1.5 text-sm font-bold text-[var(--color-text)]">
              <BrandLogo variant="full" className="h-6 w-[104px]" />
            </div>
            <nav className="space-y-1 text-xs font-medium text-[var(--color-text-muted)]">
              <div className="flex w-full items-center gap-2 rounded-lg bg-[var(--color-primary-light)] px-2.5 py-2 font-bold text-[var(--color-primary)] shadow-sm">
                <MessageSquare aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span className="truncate">{t('marketing.previewConversations')}</span>
              </div>
              <div className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 transition-colors hover:text-[var(--color-text)]">
                <Package aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span className="truncate">{t('marketing.previewCatalog')}</span>
              </div>
              <div className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 transition-colors hover:text-[var(--color-text)]">
                <ShoppingBag aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span className="truncate">{t('marketing.previewOrders')}</span>
              </div>
              <div className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 transition-colors hover:text-[var(--color-text)]">
                <Users aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span className="truncate">{t('marketing.previewTeam')}</span>
              </div>
            </nav>
          </aside>

          <div className="flex min-w-0 flex-col gap-3.5 bg-[var(--color-surface-subtle)] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3 shrink-0">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold shadow-sm ${stepData.badgeColor} transition-all duration-300`}>
                <Sparkles className="h-3.5 w-3.5" />
                {stepData.badgeText}
              </span>
              <span className="rounded-full bg-[var(--color-surface)] px-2.5 py-1 text-[10px] font-semibold text-[var(--color-text-muted)] border border-[var(--color-border)]">
                {isPaused ? t('marketing.flowPaused') : t('marketing.flowStepIndicator', { current: currentStep + 1, total: steps.length })}
              </span>
            </div>

            {/* Chat Area Component Container */}
            <div className="relative rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm overflow-hidden">
              {/* Success Overlay - Constrained strictly inside the chat component */}
              <div className={`absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/40 dark:bg-black/60 backdrop-blur-xs transition-all duration-500 ${
                showSuccessOverlay ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
              }`}>
                <div className={`flex flex-col items-center justify-center p-4 sm:p-5 rounded-2xl bg-[var(--color-surface)] border border-emerald-500/40 shadow-2xl transition-all duration-500 transform ${
                  showSuccessOverlay ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
                }`}>
                  <div className="relative flex items-center justify-center h-14 w-14 sm:h-16 sm:w-16 rounded-full bg-emerald-500 text-white shadow-xl shadow-emerald-500/30">
                    <Check className="h-8 w-8 sm:h-10 sm:w-10 stroke-[3]" />
                    <span className="absolute -inset-1 rounded-full border-2 border-emerald-400 animate-ping opacity-40" />
                  </div>
                  <span className="mt-2 text-sm sm:text-base font-extrabold text-emerald-600 dark:text-emerald-400 tracking-wide">
                    ¡Compra exitosa!
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--color-text-muted)]">
                    Pedido #3049 completado
                  </span>
                </div>
              </div>

              {/* Play Overlay - Shown when animation finishes and is not playing */}
              {showPlayOverlay && !showSuccessOverlay && (
                <button
                  type="button"
                  onClick={handlePlay}
                  aria-label="Volver a reproducir animación"
                  className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/50 dark:bg-black/70 backdrop-blur-xs transition-all duration-300 group cursor-pointer"
                >
                  <div className="flex flex-col items-center justify-center p-4 sm:p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-primary)]/40 shadow-2xl group-hover:scale-105 transition-transform">
                    <div className="relative flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-[var(--color-primary)] text-white shadow-lg shadow-[var(--color-primary)]/30 group-hover:bg-[var(--color-primary-hover)] transition-colors">
                      <Play className="h-7 w-7 sm:h-8 sm:w-8 ml-1 fill-white" />
                    </div>
                    <span className="mt-2.5 text-xs sm:text-sm font-bold text-[var(--color-text)]">
                      Ver animación de nuevo
                    </span>
                    <span className="text-[10px] font-medium text-[var(--color-text-muted)]">
                      Haz clic para reiniciar la demostración
                    </span>
                  </div>
                </button>
              )}

              <div ref={chatContainerRef} className="h-[17.5rem] min-h-[17.5rem] max-h-[17.5rem] p-4 sm:p-5 overflow-y-auto space-y-3.5">
              <div className="flex items-center justify-between pb-2 border-b border-[var(--color-border)] text-xs text-[var(--color-text-muted)]">
                <span className="font-bold text-[var(--color-text)] flex items-center gap-1.5">
                  <MessageSquare className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                  Chat en vivo • Sofía Gómez
                </span>
                <span>Canal WhatsApp</span>
              </div>

              {steps
                .slice(0, phase === 'typing' ? currentStep : currentStep + 1)
                .map((msg, idx) => {
                  const isLatest = idx === currentStep;
                  const stepTime = systemTimes[idx] || msg.time;

                  let checkStatus: 'sending' | 'delivered' | 'read' = 'read';
                  if (isLatest) {
                    if (phase === 'sending') checkStatus = 'sending';
                    else if (phase === 'delivered') checkStatus = 'delivered';
                    else checkStatus = 'read';
                  }

                  return (
                    <div 
                      key={msg.id} 
                      className="flex gap-2.5 items-start transition-all duration-500 animate-fadeIn"
                    >
                      {msg.isCustomer ? (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 text-xs font-bold shadow-sm border border-amber-200 dark:border-amber-800">
                          SG
                        </span>
                      ) : (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-light)] p-1.5 shadow-sm border border-[var(--color-border)]">
                          <BrandLogo variant="mark" className="h-4 w-4" />
                        </span>
                      )}
                      <div className="flex-1 space-y-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[var(--color-text)] truncate">{msg.senderName}</span>
                        </div>
                        <div className={`p-3 rounded-2xl text-xs sm:text-sm leading-relaxed overflow-hidden ${
                          msg.id === 'success'
                            ? 'bg-emerald-50 border border-emerald-200 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-200 font-semibold shadow-sm'
                            : 'bg-[var(--color-surface-subtle)] text-[var(--color-text)] border border-[var(--color-border)]'
                        }`}>
                          <span>{msg.message}</span>
                          {msg.id === 'success' && (
                            <div className="mt-2 flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                              <Check className="h-4 w-4" />
                              ¡Pago verificado y pedido #3049 despachado con éxito! 🎉
                            </div>
                          )}
                          <span className="float-right -mb-1 ml-3 mt-1 inline-flex items-center gap-1 text-[10px] font-normal leading-none text-[var(--color-text-muted)] select-none">
                            <span>{stepTime}</span>
                            {checkStatus === 'sending' && (
                              <>
                                <Check aria-hidden="true" className="h-3.5 w-3.5 text-[var(--color-text-muted)] transition-all duration-300" />
                                <span className="sr-only">{t('conversations.messages.sent')}</span>
                              </>
                            )}
                            {checkStatus === 'delivered' && (
                              <>
                                <CheckCheck aria-hidden="true" className="h-3.5 w-3.5 text-[var(--color-text-muted)] transition-all duration-300" />
                                <span className="sr-only">{t('conversations.messages.delivered')}</span>
                              </>
                            )}
                            {checkStatus === 'read' && (
                              <>
                                <CheckCheck aria-hidden="true" className="h-3.5 w-3.5 text-sky-500 dark:text-sky-400 transition-all duration-300" />
                                <span className="sr-only">{t('conversations.messages.read')}</span>
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}

              {stepData.isCustomer && phase === 'typing' && (
                <div className="flex gap-2.5 items-center transition-all duration-300 animate-fadeIn py-1">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 text-xs font-bold shadow-sm border border-amber-200 dark:border-amber-800">
                    SG
                  </span>
                  <div className="flex items-center gap-2 rounded-2xl bg-[var(--color-surface-subtle)] px-3.5 py-2 border border-[var(--color-border)] shadow-xs">
                    <span className="text-xs font-semibold text-[var(--color-text)]">{stepData.senderName}</span>
                    <span className="text-[10px] text-[var(--color-text-muted)]">{t('marketing.flowTyping')}</span>
                    <span className="inline-flex items-center gap-1 ml-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)] animate-bounce [animation-delay:-0.3s]" />
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)] animate-bounce [animation-delay:-0.15s]" />
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)] animate-bounce" />
                    </span>
                  </div>
                </div>
              )}
            </div>
            </div>

            {/* Vendor Composer Input Bar */}
            <div className="flex items-center gap-2 border-t border-[var(--color-border)] pt-2.5 shrink-0">
              <div className="relative flex-1">
                <input
                  type="text"
                  readOnly
                  value={
                    !stepData.isCustomer && (phase === 'typing' || phase === 'sending')
                      ? typedText
                      : ''
                  }
                  placeholder={t('marketing.composerPlaceholder')}
                  className={`w-full rounded-xl border px-3.5 py-2 text-xs font-medium transition-all shadow-2xs ${
                    !stepData.isCustomer && (phase === 'typing' || phase === 'sending')
                      ? 'border-[var(--color-primary)] bg-[var(--color-surface)] text-[var(--color-text)] ring-2 ring-[var(--color-primary-light)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] placeholder-[var(--color-text-muted)]'
                  }`}
                />
              </div>
              <button
                type="button"
                aria-label={t('common.send')}
                disabled={stepData.isCustomer || phase !== 'sending'}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-all shadow-xs ${
                  !stepData.isCustomer && phase === 'sending'
                    ? 'bg-[var(--color-primary)] text-white scale-110 ring-2 ring-[var(--color-primary-light)]'
                    : 'bg-[var(--color-primary-light)] text-[var(--color-primary)] opacity-80'
                }`}
              >
                <Send className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-muted)] px-1 shrink-0">
              <span className="flex items-center gap-1.5 font-semibold text-[var(--color-primary)]">
                <Bot className="h-4 w-4" />
                {!isPlaying 
                  ? 'Animación finalizada' 
                  : currentStep === 3 
                    ? t('marketing.flowSuccessStatus') 
                    : t('marketing.flowAutoStatus')}
              </span>
              <span className="text-[10px] italic">
                {!isPlaying
                  ? 'Haz clic en el botón de reproducción para volver a ver'
                  : t('marketing.flowHoverHint')}
              </span>
            </div>
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-[11px] leading-relaxed text-[var(--color-text-muted)] flex items-center justify-center gap-1.5 px-2">
        <Info className="h-3.5 w-3.5 shrink-0 text-[var(--color-primary)]" />
        <span>{t('marketing.flowDisclaimer')}</span>
      </p>
    </figure>
  );
};

export const MarketingLandingPage = () => {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const appUrl = panelOrigin();

  useEffect(() => {
    document.title = `SalePilot | ${t('marketing.heroEyebrow')}`;
    headingRef.current?.focus();
  }, [t]);

  const features: FeatureCardProps[] = [
    {
      icon: MessageSquare,
      title: t('marketing.conversationsTitle'),
      description: t('marketing.conversationsDescription'),
    },
    {
      icon: Package,
      title: t('marketing.catalogTitle'),
      description: t('marketing.catalogDescription'),
    },
    {
      icon: ShoppingBag,
      title: t('marketing.ordersTitle'),
      description: t('marketing.ordersDescription'),
    },
    {
      icon: Bot,
      title: t('marketing.assistantTitle'),
      description: t('marketing.assistantDescription'),
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--color-surface)] text-[var(--color-text)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--color-surface)] focus:px-4 focus:py-3 focus:font-semibold focus:text-[var(--color-text)] focus:shadow-lg"
      >
        {t('common.skip_to_content')}
      </a>

      <div className="bg-[var(--color-primary)] px-4 py-2 text-center text-xs font-semibold text-[var(--color-primary-contrast)] sm:text-sm">
        {t('marketing.announcement')}
      </div>

      <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <a href="#" aria-label={t('common.appName')} className="flex min-h-11 items-center gap-2 rounded-lg font-extrabold tracking-tight text-[var(--color-text)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]">
            <BrandLogo variant="full" className="h-10 w-[168px]" />
          </a>

          <nav aria-label={t('marketing.navLabel')} className="hidden items-center gap-7 md:flex">
            <a href="#platform" className="rounded-md text-sm font-medium text-[var(--color-text-muted)] hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]">
              {t('marketing.navPlatform')}
            </a>
            <a href="#how-it-works" className="rounded-md text-sm font-medium text-[var(--color-text-muted)] hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]">
              {t('marketing.navHowItWorks')}
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-4">
            <a href={`${appUrl}/login`} className="hidden min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] sm:inline-flex">
              {t('marketing.logIn')}
            </a>
            <a href={`${appUrl}/signup`} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-[var(--color-primary-contrast)] transition-colors hover:bg-[var(--color-primary-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:ring-offset-2 sm:px-5">
              {t('marketing.createAccount')}
            </a>
          </div>
        </div>
      </header>

      <main id="main-content" className="overflow-hidden">
        <section className="relative isolate">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,var(--color-primary-light),transparent_58%)] opacity-70" />
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14 lg:px-8 lg:py-24">
            <div className="flex flex-col items-start">
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/80 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[var(--color-primary)] sm:text-sm">
                <Sparkles aria-hidden="true" className="h-4 w-4" />
                {t('marketing.heroEyebrow')}
              </p>
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="max-w-2xl text-4xl font-extrabold leading-[1.08] tracking-tight text-[var(--color-text)] outline-none sm:text-5xl lg:text-6xl"
              >
                {t('marketing.heroTitle')}
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-[var(--color-text-muted)] sm:text-lg">
                {t('marketing.heroDescription')}
              </p>
              <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <a
                  href="#platform"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-6 py-3 font-bold text-[var(--color-primary-contrast)] transition-colors hover:bg-[var(--color-primary-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:ring-offset-2"
                >
                  {t('marketing.heroPrimaryCta')}
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </a>
                <a
                  href={`${appUrl}/login`}
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-3 font-bold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:ring-offset-2"
                >
                  {t('marketing.heroSecondaryCta')}
                </a>
              </div>
            </div>

            <PlatformPreview />
          </div>
        </section>

        <section id="platform" aria-labelledby="platform-title" className="scroll-mt-8 bg-[var(--color-surface-subtle)] py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto mb-10 max-w-3xl text-center sm:mb-14">
              <p className="mb-3 text-sm font-bold uppercase tracking-[0.15em] text-[var(--color-primary)]">
                {t('marketing.platformEyebrow')}
              </p>
              <h2 id="platform-title" className="text-3xl font-extrabold tracking-tight text-[var(--color-text)] sm:text-4xl">
                {t('marketing.platformTitle')}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[var(--color-text-muted)] sm:text-lg">
                {t('marketing.platformDescription')}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4">
              {features.map((feature) => (
                <FeatureCard key={feature.title} {...feature} />
              ))}
            </div>
          </div>
        </section>

        <section id="how-it-works" aria-labelledby="workflow-title" className="scroll-mt-8 py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <p className="mb-3 text-sm font-bold uppercase tracking-[0.15em] text-[var(--color-primary)]">
                {t('marketing.workflowEyebrow')}
              </p>
              <h2 id="workflow-title" className="text-3xl font-extrabold tracking-tight text-[var(--color-text)] sm:text-4xl">
                {t('marketing.workflowTitle')}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[var(--color-text-muted)] sm:text-lg">
                {t('marketing.workflowDescription')}
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:mt-14 md:grid-cols-3">
              <article className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
                <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
                  <MessageSquare aria-hidden="true" className="h-6 w-6" />
                </span>
                <h3 className="text-lg font-bold text-[var(--color-text)]">{t('marketing.stepConversations')}</h3>
                <p className="mt-2 leading-relaxed text-[var(--color-text-muted)]">{t('marketing.stepConversationsDescription')}</p>
              </article>
              <article className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
                <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
                  <Package aria-hidden="true" className="h-6 w-6" />
                </span>
                <h3 className="text-lg font-bold text-[var(--color-text)]">{t('marketing.stepCatalog')}</h3>
                <p className="mt-2 leading-relaxed text-[var(--color-text-muted)]">{t('marketing.stepCatalogDescription')}</p>
              </article>
              <article className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
                <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
                  <ShoppingBag aria-hidden="true" className="h-6 w-6" />
                </span>
                <h3 className="text-lg font-bold text-[var(--color-text)]">{t('marketing.stepOrders')}</h3>
                <p className="mt-2 leading-relaxed text-[var(--color-text-muted)]">{t('marketing.stepOrdersDescription')}</p>
              </article>
            </div>
          </div>
        </section>

        <section className="px-4 pb-16 sm:px-6 sm:pb-24 lg:px-8">
          <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 rounded-3xl bg-[var(--color-primary)] p-6 text-[var(--color-primary-contrast)] sm:p-10 md:flex-row md:items-center md:justify-between lg:p-14">
            <div className="max-w-2xl">
              <p className="mb-3 text-sm font-bold uppercase tracking-[0.15em] opacity-90">
                {t('marketing.finalEyebrow')}
              </p>
              <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{t('marketing.finalTitle')}</h2>
              <p className="mt-4 leading-relaxed opacity-90">{t('marketing.finalDescription')}</p>
            </div>
            <a
              href={`${appUrl}/signup`}
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--color-surface)] px-6 py-3 font-bold text-[var(--color-text)] transition-colors hover:bg-[var(--color-primary-light)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-contrast)] focus:ring-offset-2 focus:ring-offset-[var(--color-primary)]"
            >
              {t('marketing.finalCta')}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div>
            <a href="#" aria-label={t('common.appName')} className="inline-flex rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]">
              <BrandLogo variant="full" className="h-8 w-[136px]" />
            </a>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">{t('marketing.footerDescription')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
            <a href={`${appUrl}/terminos`} className="rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]">
              {t('marketing.terms')}
            </a>
            <a href={`${appUrl}/privacidad`} className="rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]">
              {t('marketing.privacy')}
            </a>
            <span className="text-[var(--color-text-subtle)]">© SalePilot. {t('marketing.copyright')}</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
